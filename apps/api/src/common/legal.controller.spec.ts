import { LegalController } from './legal.controller';

describe('LegalController', () => {
  const controller = new LegalController();

  it('serves standalone Privacy Policy HTML with core disclosures', () => {
    const html = controller.getPrivacyPolicy();
    expect(html).toContain('Privacy Policy');
    expect(html).toContain('Genemax IT Solution Private Limited');
    expect(html).toContain('Cloudflare R2');
    expect(html).toContain('108');
  });

  it('serves standalone Terms of Service HTML with medical & emergency disclaimers', () => {
    const html = controller.getTermsOfService();
    expect(html).toContain('Terms of Service');
    expect(html).toContain('not</strong> provide medical diagnoses');
    expect(html).toContain('112');
    expect(html).toContain('laws of India');
  });
});
