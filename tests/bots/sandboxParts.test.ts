/** Everything the sandbox runs has to fit into one page, made without any extra package */

const { build } = require('../../scripts/build-sandbox') as {
  build: () => { parts: Record<'program' | 'referee' | 'frame', string>; html: string };
};

const { parts, html } = build();

it.each(['program', 'referee', 'frame'] as const)('should put the %s into one text', key => {
  expect(parts[key]).not.toMatch(/require\("/);
  expect(() => new Function(parts[key])).not.toThrow();
  // Drawing the boards takes React, which has no business in there
  expect(parts[key]).not.toContain('react');
});

it('should make a page that connects to nothing', () => {
  expect(html).toContain("default-src 'none'");
  expect(html).toContain("connect-src 'none'");
  expect(html).not.toMatch(/\b(?:src|href)=/);
  // Three texts in two scripts, and nothing in them closes one early
  expect(html.match(/<\/script>/g)).toHaveLength(2);
});
