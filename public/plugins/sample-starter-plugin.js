Plinth.registerCommand('GRIDMARK', function() {
  Plinth.log('GRIDMARK command triggered! Marking origin point.');
  var marker1 = { type: 'LINE', p1: { x: -500, y: 0 }, p2: { x: 500, y: 0 }, color: '#38bdf8', lineWidth: 2 };
  var marker2 = { type: 'LINE', p1: { x: 0, y: -500 }, p2: { x: 0, y: 500 }, color: '#38bdf8', lineWidth: 2 };
  Plinth.addEntity(marker1);
  Plinth.addEntity(marker2);
  Plinth.log('Crosshair reference marker added at origin.');
});
Plinth.addToolButton(
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/></svg>',
  'Insert Grid Marker (GRIDMARK)',
  'GRIDMARK'
);
Plinth.log('Sample Community Plugin active. Type GRIDMARK or click tool button.');