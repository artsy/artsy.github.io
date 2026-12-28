(function() {
  if (!window.mermaid) return;

  var blocks = document.querySelectorAll("code.language-mermaid, div.language-mermaid");
  Array.prototype.forEach.call(blocks, function(block) {
    var diagram = document.createElement("pre");
    diagram.className = "mermaid";
    diagram.textContent = block.textContent.trim();

    var target = block.tagName === "CODE" ? block.parentNode : block;
    target.parentNode.replaceChild(diagram, target);
  });

  // Has to run before the load event, or Mermaid starts by itself with the default theme.
  window.mermaid.initialize({ startOnLoad: false, theme: "neutral" });

  // Diagram labels are measured at render time, so the web font has to be in first.
  document.fonts.ready.then(function() {
    window.mermaid.run().then(function() {
      // Scroll on small screens rather than shrink the labels past reading.
      Array.prototype.forEach.call(document.querySelectorAll("pre.mermaid svg"), function(svg) {
        svg.style.minWidth = svg.viewBox.baseVal.width * 0.75 + "px";
      });
    });
  });
})();
