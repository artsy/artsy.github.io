(function() {
  var blocks = document.querySelectorAll(".entry-content div.highlighter-rouge, article.post div.highlighter-rouge");
  Array.prototype.forEach.call(blocks, function(block) {
    var code = block.querySelector("pre code");
    if (!code) return;

    var language = (block.className.match(/language-([\w+#-]+)/) || [])[1];
    var bar = document.createElement("div");
    bar.className = "code-bar";

    var name = document.createElement("span");
    name.textContent = language && language !== "plaintext" ? language : "";

    var button = document.createElement("button");
    button.type = "button";
    button.textContent = "Copy";
    button.setAttribute("aria-live", "polite");
    button.addEventListener("click", function() {
      function done(message) {
        button.textContent = message;
        setTimeout(function() { button.textContent = "Copy"; }, 2000);
      }
      if (!navigator.clipboard) return done("Could not copy");
      navigator.clipboard.writeText(code.textContent.replace(/\n$/, "")).then(
        function() { done("Copied"); },
        function() { done("Could not copy"); }
      );
    });

    bar.appendChild(name);
    bar.appendChild(button);
    block.classList.add("code-frame");
    block.insertBefore(bar, block.firstChild);
  });
})();
