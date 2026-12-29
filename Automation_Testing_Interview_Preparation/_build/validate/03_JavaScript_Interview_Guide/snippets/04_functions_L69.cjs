console.log(declared());          // works: declaration is hoisted with body
try {
  console.log(expressed());
} catch (e) {
  console.log(e.constructor.name + ': ' + e.message);
}
function declared() { return 'declared ok'; }
var expressed = function () { return 'expressed ok'; };
