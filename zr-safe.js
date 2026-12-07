/* ZORYA safety net (added 07.12.2026): React crashes the whole page with
   "Failed to execute 'removeChild' on 'Node'" when something outside React changed the page first
   (browser translation, extensions, Safari, or our add-on scripts). Instead of a blank page,
   skip that one step quietly. Well-known fix, see github.com/facebook/react/issues/11538. */
(function () {
  if (typeof Node !== 'function' || !Node.prototype || Node.prototype.__zrSafe) return;
  var rc = Node.prototype.removeChild, ib = Node.prototype.insertBefore;
  Node.prototype.removeChild = function (child) {
    if (child && child.parentNode !== this) { if (child.parentNode) return child.parentNode.removeChild(child); return child; }
    return rc.apply(this, arguments);
  };
  Node.prototype.insertBefore = function (node, ref) {
    if (ref && ref.parentNode !== this) return this.appendChild(node);
    return ib.apply(this, arguments);
  };
  Node.prototype.__zrSafe = true;
})();
