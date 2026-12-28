document.addEventListener("DOMContentLoaded", function() {
  var icon = '<svg aria-hidden="true" viewBox="0 0 24 24" width="0.75em" height="0.75em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>';
  var headings = document.querySelectorAll(
    ".entry-content h1[id], .entry-content h2[id], .entry-content h3[id], .entry-content h4[id], " +
    "article.post h1[id], article.post h2[id], article.post h3[id], article.post h4[id]"
  );

  Array.prototype.forEach.call(headings, function(heading) {
    var anchor = document.createElement("a");
    anchor.href = "#" + heading.id;
    anchor.className = "heading-link";
    anchor.innerHTML = icon;
    anchor.setAttribute("aria-label", "Copy link to " + heading.textContent);

    var status = document.createElement("span");
    status.className = "heading-link-status";
    status.setAttribute("role", "status");

    function show(message) {
      status.textContent = message;
      setTimeout(function() { status.textContent = ""; }, 2000);
    }

    heading.classList.add("has-heading-link");
    heading.addEventListener("click", function(event) {
      var link = event.target.closest("a");
      if (link && link !== anchor) return;
      if (!link && String(window.getSelection())) return;
      event.preventDefault();

      var url = location.href.split("#")[0] + "#" + heading.id;
      history.replaceState(history.state, "", url);

      if (!navigator.clipboard) return show("Copy it from the address bar");
      navigator.clipboard.writeText(url).then(
        function() { show("Link copied"); },
        function() { show("Copy it from the address bar"); }
      );
    });

    heading.appendChild(anchor);
    heading.appendChild(status);
  });
});
