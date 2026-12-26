# Title: Callouts
# Description: Turns GitHub's callout syntax into styled boxes. Types: NOTE, TIP, IMPORTANT, WARNING, CAUTION.
#
# > [!NOTE]
# > Useful background for the reader.

require 'kramdown'

module Callouts
  MARKER = /\A\s*<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:<br \/>)?(?:\n|(?=<\/p>))/

  def convert_blockquote(el, indent)
    html = super
    body = html.sub(/\A\s*<blockquote[^>]*>/, '').sub(/<\/blockquote>\s*\z/, '')
    match = body.match(MARKER)
    return html unless match

    type = match[1].downcase
    body = body.sub(MARKER, '<p>').sub(/\A<p><\/p>\s*/, '')
    "<div class=\"markdown-alert markdown-alert-#{type}\" role=\"note\">\n" \
      "<p class=\"markdown-alert-title\">#{type.capitalize}</p>\n#{body}</div>\n"
  end
end

Kramdown::Converter::Html.prepend(Callouts)
