/**
 * Plinth CAD
 * Copyright 2026 David Paul Sales
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// ---- Global Universal Undo/Redo Manager ----
export class UndoManager {
  constructor(app = null, maxSize = 120) { 
    this.app = app;
    this.undoStack = []; 
    this.redoStack = []; 
    this.maxSize = maxSize;
    this._activeTransaction = null;
  }

  beginTransaction(name = 'Action') {
    if (this._activeTransaction) {
      this._activeTransaction.depth = (this._activeTransaction.depth || 1) + 1;
      return;
    }
    this._activeTransaction = {
      name,
      depth: 1,
      actions: []
    };
  }

  endTransaction() {
    if (!this._activeTransaction) return;
    this._activeTransaction.depth = (this._activeTransaction.depth || 1) - 1;
    if (this._activeTransaction.depth <= 0) {
      const tx = this._activeTransaction;
      this._activeTransaction = null;
      if (tx.actions && tx.actions.length > 0) {
        if (tx.actions.length === 1) {
          this.push(tx.actions[0]);
        } else {
          // Merge into composite transaction action
          this.push({
            type: 'composite',
            name: tx.name,
            actions: tx.actions
          });
        }
      }
    }
  }

  cancelTransaction() {
    this._activeTransaction = null;
  }

  async executeTransaction(name, fn) {
    this.beginTransaction(name);
    try {
      const result = await fn();
      this.endTransaction();
      return result;
    } catch (err) {
      this.cancelTransaction();
      throw err;
    }
  }

  push(action) {
    if (!action) return;
    if (this._activeTransaction) {
      this._activeTransaction.actions.push(action);
      return;
    }
    if (this.app) {
      this.app.isDirty = true;
      if (action.type !== 'add' && action.type !== 'delete' && action.type !== 'add_batch' && action.type !== 'delete_batch') {
        this.app._modelRevision = (this.app._modelRevision || 0) + 1;
        this.app._spatialRevision = this.app._modelRevision;
      }
    }
    this.undoStack.push(action);
    if (this.undoStack.length > this.maxSize) this.undoStack.shift();
    this.redoStack = [];
    this.syncUI();
  }

  undo() {
    if (!this.undoStack.length) return null;
    if (this.app) {
      this.app.isDirty = true;
      this.app._modelRevision = (this.app._modelRevision || 0) + 1;
    }
    const a = this.undoStack.pop();
    this.redoStack.push(a);
    this.syncUI();
    return a;
  }

  redo() {
    if (!this.redoStack.length) return null;
    if (this.app) {
      this.app.isDirty = true;
      this.app._modelRevision = (this.app._modelRevision || 0) + 1;
    }
    const a = this.redoStack.pop();
    this.undoStack.push(a);
    this.syncUI();
    return a;
  }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }

  getUndoActionName() {
    if (!this.undoStack.length) return '';
    const top = this.undoStack[this.undoStack.length - 1];
    return top.name || top.type || 'Action';
  }

  getRedoActionName() {
    if (!this.redoStack.length) return '';
    const top = this.redoStack[this.redoStack.length - 1];
    return top.name || top.type || 'Action';
  }

  syncUI() {
    if (typeof document === 'undefined') return;
    const undoBtn = document.getElementById('btnUndo') || document.querySelector('[data-action="undo"]');
    const redoBtn = document.getElementById('btnRedo') || document.querySelector('[data-action="redo"]');
    if (undoBtn) {
      undoBtn.classList.toggle('disabled', !this.canUndo());
      undoBtn.setAttribute('title', this.canUndo() ? `Undo ${this.getUndoActionName()} (Ctrl+Z)` : 'Undo (Ctrl+Z)');
    }
    if (redoBtn) {
      redoBtn.classList.toggle('disabled', !this.canRedo());
      redoBtn.setAttribute('title', this.canRedo() ? `Redo ${this.getRedoActionName()} (Ctrl+Y)` : 'Redo (Ctrl+Y)');
    }
  }
}