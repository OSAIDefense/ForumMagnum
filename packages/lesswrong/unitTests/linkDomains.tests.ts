import { linkDomainsSetting } from '@/lib/instanceSettings';
import { classifyHost, classifyLink } from '@/lib/routeUtil';
import { prodOsai } from '@/server/settings/prodOsai';
import { routePreviewComponentMapping } from '@/lib/routeChecks/hoverPreviewRoutes';

describe('classifyHost', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps LessWrong's domains when linkDomains is unset", () => {
    jest.spyOn(linkDomainsSetting, 'get').mockReturnValue(null);
    expect(classifyHost('www.lesswrong.com')).toBe('onsite');
    expect(classifyHost('www.greaterwrong.com')).toBe('mirrorOfUs');
    expect(classifyHost('forum.osaidefense.org')).toBe('offsite');
  });

  it("treats only the OSAI forum as onsite with OSAI's settings", () => {
    jest.spyOn(linkDomainsSetting, 'get').mockReturnValue(prodOsai.linkDomains);
    expect(classifyLink('https://forum.osaidefense.org/posts/FoCwmT5yWmnqGMjfh')).toBe('onsite');
    expect(classifyLink('/posts/FoCwmT5yWmnqGMjfh')).toBe('onsite');
    expect(classifyLink('https://www.lesswrong.com/posts/gFMH3Cqw4XxwL69iy')).toBe('offsite');
    expect(classifyHost('www.greaterwrong.com')).toBe('offsite');
  });
});

describe("OSAI's link preview samples", () => {
  it('names only routes that have link previews', () => {
    const previewRoutes = Object.keys(routePreviewComponentMapping);
    const unknownRoutes = prodOsai.linkPreviewSamples.unusedRoutes.filter((route) => !previewRoutes.includes(route));
    expect(unknownRoutes).toEqual([]);
  });
});
