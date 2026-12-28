(function() {
  var post = document.querySelector(".entry-content, article.post");
  if (!post) return;
  var headings = Array.prototype.slice.call(post.querySelectorAll("h2[id], h3[id]"));
  if (headings.length < 2) return;

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  var tree = element("aside", "toc");
  var title = document.querySelector("header#page h1, .entry-title");
  if (title) tree.appendChild(element("p", "toc-title", title.textContent.trim()));
  tree.appendChild(element("p", "toc-label", "Tree"));

  var nav = element("nav");
  nav.setAttribute("aria-label", "On this page");
  var links = headings.map(function(heading) {
    var link = element("a", "toc-" + heading.tagName.toLowerCase());
    link.href = "#" + heading.id;
    link.appendChild(element("span", "toc-text", heading.textContent.trim()));
    nav.appendChild(link);
    return link;
  });
  tree.appendChild(nav);

  var url = location.href.split("#")[0];
  var share = element("div", "toc-share");
  share.appendChild(element("p", "toc-label", "Share"));
  var name = encodeURIComponent(title ? title.textContent.trim() : document.title);
  var address = encodeURIComponent(url);
  [
    ["X.com", "https://x.com/intent/post?text=" + name + "&url=" + address],
    ["LinkedIn", "https://www.linkedin.com/sharing/share-offsite/?url=" + address],
    ["Email", "mailto:?subject=" + name + "&body=" + address]
  ].forEach(function(target) {
    var link = element("a", "", target[0]);
    link.href = target[1];
    if (target[0] !== "Email") {
      link.target = "_blank";
      link.rel = "noopener";
    }
    share.appendChild(link);
  });
  var copy = element("button", "", "Copy URL");
  copy.type = "button";
  copy.addEventListener("click", function() {
    function done(message) {
      copy.textContent = message;
      setTimeout(function() { copy.textContent = "Copy URL"; }, 2000);
    }
    if (!navigator.clipboard) return done("Could not copy");
    navigator.clipboard.writeText(url).then(
      function() { done("Copied"); },
      function() { done("Could not copy"); }
    );
  });
  share.appendChild(copy);
  tree.appendChild(share);
  document.body.appendChild(tree);

  var meta = document.querySelector(".meta-container");
  function update() {
    var box = post.getBoundingClientRect();
    var room = box.left + parseFloat(getComputedStyle(post).paddingLeft);
    if (meta) room = Math.min(room, meta.getBoundingClientRect().left);
    var full = room >= 200;
    tree.classList.toggle("toc-rail", !full);
    tree.style.width = full ? Math.min(room - 40, 280) + "px" : "";
    // Waits for the page header to scroll away, and leaves before the footer.
    tree.classList.toggle("visible", box.top < 140 && box.bottom > window.innerHeight / 2);

    var current = -1;
    headings.forEach(function(heading, i) {
      if (heading.getBoundingClientRect().top < 160) current = i;
    });
    links.forEach(function(link, i) {
      if (i === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  window.addEventListener("load", update);
  update();
})();
