(function() {
  if (!document.querySelector(".entry-content, article.post")) return;

  var button = document.createElement("button");
  button.type = "button";
  button.className = "back-to-top";
  button.setAttribute("aria-label", "Back to top");
  button.textContent = "↑";
  button.addEventListener("click", function() {
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
  });
  document.body.appendChild(button);

  function update() {
    button.classList.toggle("visible", window.scrollY > window.innerHeight);
  }
  window.addEventListener("scroll", update, { passive: true });
  update();
})();
