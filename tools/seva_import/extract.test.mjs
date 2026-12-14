import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanPhones, discoverLinks, extractPage, mergeFindings } from './extract.mjs';

const html = `<html><head><title>Shri Gaushala</title><meta name="description" content="We look after cows."></head><body>
<a href="/about-us">About</a><a href="/volunteer">Volunteer</a><a href="https://other.org/contact">x</a>
<h1>Shri Gaushala</h1><p>Address: Barsana Road, Mathura, Uttar Pradesh 281001</p>
<a href="tel:+91 98765 43210">Call</a><a href="mailto:info@gaushala.org">mail</a><a href="https://wa.me/919876543210">wa</a>
<p>Registration No: 1234/2005. 80G and 12A available. Become a volunteer with us. Donate green fodder.</p>
<script>var x = "fake@example.com"</script></body></html>`;

test('extracts only stated facts', () => {
  const p = extractPage(html, 'https://gaushala.org/');
  assert.deepEqual(p.tel, ['+91 98765 43210']);
  assert.deepEqual(p.mail, ['info@gaushala.org']);
  assert.deepEqual(p.wa, ['919876543210']);
  assert.match(p.reg, /1234\/2005/);
  assert.deepEqual(p.certs, ['12A', '80G']);
  assert.equal(p.help.volunteer, true);
  assert.equal(p.help.goods, true);
  assert.equal(p.help.services, false);
  assert.ok(!p.textMails.includes('fake@example.com'));
  assert.equal(p.pins[0], '281001');
});

test('links: same host only, relevant first', () => {
  const l = discoverLinks(html, 'https://gaushala.org/');
  assert.deepEqual(l.sort(), ['https://gaushala.org/about-us', 'https://gaushala.org/volunteer']);
});

test('merge keeps the source page of every value', () => {
  const f = mergeFindings([extractPage(html, 'https://gaushala.org/')]);
  assert.equal(f.phones[0].url, 'https://gaushala.org/');
  assert.equal(f.emails[0].value, 'info@gaushala.org');
  assert.equal(f.help.volunteer, 'https://gaushala.org/');
  assert.deepEqual(f.whatsapp.map((x) => x.value), ['919876543210']);
});

test('junk phone numbers are dropped', () => {
  assert.deepEqual(cleanPhones(['1234', '9999999999', '0565 2423456', '+91 98765 43210', '98765-43210']), ['0565 2423456', '+91 98765 43210']);
});
