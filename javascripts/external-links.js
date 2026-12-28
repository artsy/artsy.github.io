(function() {
  var links = document.querySelectorAll(".entry-content a[href], article.post:not([data-not-body]) a[href]");
  Array.prototype.forEach.call(links, function(link) {
    if (!/^https?:$/.test(link.protocol)) return;
    // Older posts link to this blog by its full address.
    if (link.hostname === location.hostname || link.hostname === "artsy.github.io") return;
    link.target = "_blank";
    link.relList.add("noopener");
  });
})();
