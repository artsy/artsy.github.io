(function() {
  if (!document.fragmentDirective) return;

  var label = "Copy link to quote";
  var button = document.createElement("button");
  button.type = "button";
  button.className = "quote-share";
  button.hidden = true;
  document.body.appendChild(button);

  var link = "";
  var timer;

  function clean(text) { return text.replace(/\s+/g, " ").trim(); }
  // A bare "-" has a meaning of its own in a text fragment.
  function encode(text) { return encodeURIComponent(text).replace(/-/g, "%2D"); }
  function closest(node, selector) {
    return (node.nodeType === 1 ? node : node.parentNode).closest(selector);
  }
  function block(node) {
    return closest(node, "p, li, td, th, h1, h2, h3, h4, blockquote, figcaption");
  }

  // A triple click ends the selection outside the paragraph, so keep only the text in it.
  function textOnly(range) {
    var walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
    var node = walker.currentNode.nodeType === 3 ? walker.currentNode : walker.nextNode();
    var text;
    for (; node; node = walker.nextNode()) {
      if (!range.intersectsNode(node)) continue;
      var from = node === range.startContainer ? range.startOffset : 0;
      var to = node === range.endContainer ? range.endOffset : node.length;
      if (!node.data.slice(from, to).trim()) continue;
      if (!text) {
        text = document.createRange();
        text.setStart(node, from);
      }
      text.setEnd(node, to);
    }
    return text;
  }

  // Browsers only match whole words, so a half-selected word is completed.
  function wholeWords(range) {
    var whole = range.cloneRange();
    var letter = /[\p{L}\p{N}_'’]/u;
    var start = whole.startContainer;
    var end = whole.endContainer;
    var i = whole.startOffset;
    if (letter.test(start.data[i] || "")) while (i > 0 && letter.test(start.data[i - 1])) i--;
    whole.setStart(start, i);
    i = whole.endOffset;
    if (letter.test(end.data[i - 1] || "")) while (i < end.length && letter.test(end.data[i])) i++;
    whole.setEnd(end, i);
    return whole;
  }

  function inBody(node) {
    return closest(node, ".entry-content, article.post:not([data-not-body])") && !closest(node, "pre");
  }

  function quoteLink(range) {
    var whole = wholeWords(range);
    var text = clean(whole.toString());
    if (text.split(" ").length < 3) return "";

    var fragment = encode(text);
    var first = block(whole.startContainer);
    var last = block(whole.endContainer);
    if (first !== last || text.length > 200) {
      // An exact match cannot cross paragraphs, so long quotes give their first and last words.
      var head = whole.cloneRange();
      var tail = whole.cloneRange();
      if (first !== last && first && last) {
        head.setEnd(first, first.childNodes.length);
        tail.setStart(last, 0);
      }
      var opening = clean(head.toString()).split(" ").slice(0, 6).join(" ");
      var closing = clean(tail.toString()).split(" ").slice(-6).join(" ");
      if (!opening || !closing) return "";
      fragment = encode(opening) + "," + encode(closing);
    }
    return location.origin + location.pathname + "#:~:text=" + fragment;
  }

  function place() {
    button.hidden = true;
    var selection = getSelection();
    if (!selection.rangeCount || selection.isCollapsed) return;
    var range = textOnly(selection.getRangeAt(0));
    if (!range || !inBody(range.startContainer) || !inBody(range.endContainer)) return;

    link = quoteLink(range);
    if (!link) return;
    button.textContent = label;
    button.hidden = false;
    var box = range.getBoundingClientRect();
    var left = box.left + box.width / 2 - button.offsetWidth / 2;
    button.style.left = Math.min(Math.max(left, 8), document.documentElement.clientWidth - button.offsetWidth - 8) + "px";
    // Below the text, clear of the phone's own selection menu.
    button.style.top = box.bottom + window.scrollY + 10 + "px";
  }

  document.addEventListener("selectionchange", function() {
    clearTimeout(timer);
    timer = setTimeout(place, 250);
  });
  // Pressing the button must not clear the selection it is about.
  button.addEventListener("pointerdown", function(event) { event.preventDefault(); });
  button.addEventListener("mousedown", function(event) { event.preventDefault(); });
  button.addEventListener("click", function() {
    function done(message) {
      button.textContent = message;
      setTimeout(function() {
        if (button.textContent === message) button.hidden = true;
      }, 1500);
    }
    navigator.clipboard.writeText(link).then(
      function() { done("Link copied"); },
      function() { done("Could not copy"); }
    );
  });
})();
