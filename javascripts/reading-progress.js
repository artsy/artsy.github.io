document.addEventListener("DOMContentLoaded", function() {
  var post = document.querySelector(".entry-content, article.post");
  if (!post) return;

  var bar = document.createElement("div");
  bar.className = "reading-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);

  function update() {
    var rect = post.getBoundingClientRect();
    var progress = -rect.top / Math.max(rect.height - window.innerHeight, 1);
    bar.style.transform = "scaleX(" + Math.min(Math.max(progress, 0), 1) + ")";
  }

  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  window.addEventListener("load", update);
  update();
});
