// The four cakes. The first two lines colour the 3D parts and paint the page (style.css uses the same names).
// The sprinkles change colour from one year to the next, and paper is the confetti.
const Cakes = {
  pistachio: {
    frosting: '#9dba67', glaze: '#a80f2f', cherry: '#8f0820', stem: '#55702a', nut: '#7d9c36', plate: '#f6e8d2', icing: '#fff8e8', waxEdge: '#ffc4d6',
    cream: '#ffecca', wall: '#cfe39b', night: '#25040f', wax: '#f0386b',
    paint: { wall: '#cfe39b', night: '#25040f', deep: '#a80f2f', cream: '#fff1d6', sweet: '#ffb3c6', wax: '#f0386b', 'on-wax': '#25040f' },
    sprinkles: ['#3f7d2c', '#fffaf0', '#e0234f'],
    paper: ['#c8102e', '#fff8e8', '#4f7a2a', '#ffb92e', '#f0386b']
  },
  strawberry: {
    frosting: '#ea7f9a', glaze: '#c20f2b', cherry: '#c8102e', stem: '#4c7a2c', nut: '#ffd98c', plate: '#f7e4da', icing: '#fff9f2', waxEdge: '#fff0b8',
    cream: '#ffecd8', wall: '#ffc9d3', night: '#2a0410', wax: '#ffb91f',
    paint: { wall: '#ffc9d3', night: '#2a0410', deep: '#b10d28', cream: '#fff3e4', sweet: '#ffd66b', wax: '#ffb91f', 'on-wax': '#25040f' },
    sprinkles: ['#c20f2b', '#fffaf0', '#2f7a45'],
    paper: ['#c20f2b', '#fff9f2', '#f2557c', '#4c7a2c', '#ff8a3c']
  },
  chocolate: {
    frosting: '#5f3220', glaze: '#2c130a', cherry: '#a30d26', stem: '#5d6a28', nut: '#d69a52', plate: '#f2dfc6', icing: '#ffe8c9', waxEdge: '#b7f0e4',
    cream: '#ffe6c4', wall: '#f7bd86', night: '#1d0805', wax: '#12a08f',
    paint: { wall: '#f7bd86', night: '#1d0805', deep: '#54250f', cream: '#ffefd9', sweet: '#9fe0d0', wax: '#12a08f', 'on-wax': '#1d0805' },
    sprinkles: ['#54250f', '#fffaf0', '#e2452c'],
    paper: ['#54250f', '#fff2e0', '#e8452c', '#12806f', '#ffb52e']
  },
  orange: {
    frosting: '#ffe6bd', glaze: '#f06408', cherry: '#e2480c', stem: '#3b7630', nut: '#ffbd52', plate: '#f8e8d0', icing: '#dd4c06', waxEdge: '#bcd3ff',
    cream: '#fff8ea', wall: '#ff9d43', night: '#2b0c02', wax: '#1f5ae0',
    paint: { wall: '#ffa552', night: '#2b0c02', deep: '#ad3703', cream: '#fff4df', sweet: '#b5cfff', wax: '#1f5ae0', 'on-wax': '#ffffff' },
    sprinkles: ['#1f5ae0', '#fffaf0', '#e05a06'],
    paper: ['#1f5ae0', '#fff8ea', '#c93a04', '#ffb52e', '#3b7630']
  }
};
