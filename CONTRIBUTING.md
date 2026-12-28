# Contributing to Arch2D

Thank you for your interest in contributing to **Arch2D**! We welcome collaborations, bug reports, documentation improvements, and Pull Requests from the architecture, engineering, and open-source developer community.

---

## Ways to Contribute

- **Report Bugs:** Open an issue with your OS/browser, Arch2D version, clear steps to reproduce, and screenshots (no proprietary software UI).
- **Suggest Features:** Propose new 2D drafting tools, file-format improvements, or UX enhancements via GitHub Issues.
- **Submit Code (Pull Requests):** Fix bugs, improve DXF/DWG/PDF fidelity, optimize rendering performance, or enhance documentation.
- **Plugin Development:** Build standalone `.npi` plugins for the ArchSuite Plugin Marketplace (`https://www.getarchsuite.com`).

---

## Contribution Workflow

1. **Fork** this repository (`https://github.com/Archsuite/arch2d`) to your GitHub account.
2. **Create a feature branch** from `main`:
   ```bash
   git checkout -b feat/short-description
   ```
3. **Make focused, minimal changes** that keep the core browser workspace clean and fast.
4. **Verify locally** before pushing:
   ```bash
   npm install
   npm run build
   ```
5. **Commit** with a clear message and **open a Pull Request** targeting `main`.

---

## Cleanroom & Intellectual Property Rules

- **No proprietary references:** Do **not** submit screenshots, assets, icons, decompiled code, or copied wording from proprietary CAD/BIM software (such as AutoCAD, Revit, Archicad, etc.).
- **Original work only:** Every contribution must be your own original work or properly licensed under a license compatible with **Apache-2.0**.
- **License agreement:** By submitting a Pull Request, you agree that your contribution is licensed under the repository's **Apache-2.0** license.

---

## Security & Code Rules

- **No secrets or credentials:** Never commit API keys, tokens, `.env` files, or private backend URLs.
- **No telemetry or tracking:** Arch2D is local-first and offline-friendly—do not add analytics, ads, or external tracking scripts.
- **Keep optional studios modular:** Keep optional studios (`Architecture`, `Structural`, `MEP`, `Site`, `Presenter`, `Annotation & Scale Preset Manager`) disabled by default unless explicitly discussed in an issue.
- **Do not push directly to `main`:** All external contributions must go through Pull Request review.

---

## Code of Conduct

Be respectful, constructive, and collaborative in issues, discussions, and Pull Request reviews. Maintainer: **Dsales Architect** (`dsalesarchitect@gmail.com`).
