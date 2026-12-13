import { dataToMarkdown, htmlToMarkdown, markdownToHtmlNoLaTeX } from "@/server/editor/conversionUtils";
import { turndown4Escape } from "@/server/editor/turndownEscape";

describe("turndown4Escape", () => {
  it("escapes underscores and stars only where they could read as emphasis", () => {
    expect(turndown4Escape("snake_case_name and __init__")).toBe("snake\\_case\\_name and \\_\\_init\\_\\_");
    expect(turndown4Escape("2*3*4 and a * b and *not em*")).toBe("2\\*3\\*4 and a * b and \\*not em\\*");
  });

  it("escapes Markdown syntax at the start of a line", () => {
    expect(turndown4Escape("- dash\n+ plus\n# hash\n> gt\n1. one")).toBe("\\- dash\n\\+ plus\n\\# hash\n\\> gt\n1\\. one");
  });

  it("leaves a dash after an inline element unescaped", () => {
    expect(htmlToMarkdown("<p>a <em>fully</em>-fledged plan and <strong>x</strong>-y</p>"))
      .toBe("a *fully*-fledged plan and **x**-y");
  });

  it("writes no backslashes into table cells", () => {
    const markdown = htmlToMarkdown("<table><thead><tr><th>a_b</th><th>c d</th></tr></thead><tbody><tr><td>x</td><td>y</td></tr></tbody></table>");
    expect(markdown).toContain("| a_b | c d |");
    expect(markdown).not.toContain("\\");
  });
});

describe("htmlToMarkdown iframes", () => {
  it("drops an embed iframe on its own", () => {
    expect(htmlToMarkdown('<p>before</p><iframe src="https://example.com/embed"></iframe><p>after</p>'))
      .toBe("before\n\nafter");
  });

  it("drops an embed iframe inside a paragraph", () => {
    expect(htmlToMarkdown('<p><iframe src="https://youtube.com/embed/x"></iframe></p>')).toBe("");
  });

  it("drops an embed iframe inside a wrapper", () => {
    expect(htmlToMarkdown('<div class="embed"><iframe src="https://example.com/embed"></iframe></div><p>after</p>'))
      .toBe("after");
  });

  it("keeps an embed iframe that holds fallback text", () => {
    expect(htmlToMarkdown('<iframe src="https://example.com/embed">Your browser cannot show this.</iframe>'))
      .toBe('<iframe src="https://example.com/embed">Your browser cannot show this.</iframe>');
  });

  it("keeps a widget iframe inside a wrapper", () => {
    expect(htmlToMarkdown('<div class="wrap"><iframe data-lexical-iframe-widget="true" srcdoc="&lt;b&gt;x&lt;/b&gt;"></iframe></div>'))
      .toBe("```widget[] apiVersion=1\n<b>x</b>\n```");
  });
});

describe("htmlToMarkdown structure", () => {
  it("indents nested content under list numbers of two digits", () => {
    const markdown = htmlToMarkdown('<ol start="9"><li>nine</li><li>ten<ul><li>inner</li></ul></li><li>eleven</li></ol>');
    expect(markdown).toBe("9.  nine\n10.  ten\n     *   inner\n11.  eleven");
    expect(markdownToHtmlNoLaTeX(markdown)).toContain("<li>ten\n<ul>\n<li>inner</li>");
  });

  it("pads inline code that starts with a backtick on both sides", () => {
    expect(htmlToMarkdown("<p><code>`start</code></p>")).toBe("`` `start ``");
  });

  it("keeps a non-ASCII space before inline math", () => {
    const html = '<p><span style="white-space:pre-wrap">fires on </span>'
      + '<i><span style="white-space:pre-wrap">in</span></i>'
      + '<span style="white-space:pre-wrap"> Rome, the French\u2006</span>'
      + '<span class="math-tex">\\(\\to\\)</span>'
      + '<span style="white-space:pre-wrap">\u2006English edit</span></p>';
    expect(htmlToMarkdown(html)).toBe("fires on *in* Rome, the French\u2006$\\to$\u2006English edit");
  });

  it("writes a formatted non-ASCII space once", () => {
    expect(dataToMarkdown("<p>word<strong>&nbsp;</strong>word</p>", "ckEditorMarkup")).toBe("word\u00a0word");
    expect(htmlToMarkdown("<p>a<i>\u2006</i>b</p>")).toBe("a\u2006b");
  });

  it("keeps indentation in a Lexical code block so a # comment is not a heading", () => {
    const html = '<pre class="code-block"><span style="white-space:pre-wrap">for x in y:</span><br>'
      + '<span style="white-space:pre-wrap">    v = x</span><br>'
      + '<span style="white-space:pre-wrap">    # a comment</span></pre>';
    expect(markdownToHtmlNoLaTeX(htmlToMarkdown(html))).not.toContain("<h1>");
  });
});
