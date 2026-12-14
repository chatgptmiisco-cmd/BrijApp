# Research brief (shared by all Brij research agents)

Goal: build GENUINE, source-referenced records of charitable organisations (NGOs, trusts, societies, foundations, gaushalas, ashrams, healthcare/education/food/elderly/disability/child/women/environment charities) for the My Seva directory. Users will contact organisations directly, so useful = what it does, where, how to contact, how people can help.

## Hard rules
- Never invent anything. A field is filled only if a cited page states it. Unknown = omit the key.
- Respect robots.txt, terms of use, rate limits. Do NOT bypass CAPTCHAs, logins, IP bans or paywalls. If a site blocks you, record it and move on.
- Third-party directories (ngosindia.org, give.do, kamdhenubharat.org, wikis, listing sites) are DISCOVERY LEADS only. Do not copy their text. Confirm each organisation from an original source (its own website, official government/registry page, official social page) before including contact details. If you cannot confirm, include the record with only name/city and `"confidence":"lead"` and no phone/email.
- Phone/email/WhatsApp: only the organisation's own official number/address as published by the organisation or an official registry. No personal numbers of individuals unless published as the organisation's official contact.
- Do NOT assume an organisation accepts volunteers, goods, services or donations; set `help_options` only when a page says so (cite it in `sources` with `field`). `requirements` only if the page explicitly states a current need, with its date; otherwise omit.
- Descriptions: write your OWN concise (1-3 sentences, <= 350 chars, English) factual description from what you read; do not paste website text.
- Coordinates: only if a source gives explicit latitude/longitude for that organisation; otherwise omit lat/lng (city/state is enough). Never estimate.
- No registration number unless a page states it. No "verified" claims of any kind.
- Images: do not download or store any. You may record `logo_url`/`photo_urls` only with licence evidence (e.g. Wikimedia Commons CC licence, or an explicit statement); otherwise omit.
- Do not use more than ~1 request/second to any one site.

## Output
Write one JSON object per line (JSONL) to the file path you are given. Schema (omit unknown keys):
{"name": "...", "org_type": "ngo|trust|foundation|society|gaushala|ashram|welfare|other", "categories": ["gau_seva","animal_welfare","education","healthcare","food","elderly","child","disability","environment","women","religious","rural","disaster","homeless","water","culture","other"],
 "description": "...", "mission": "...", "founded_year": 1999,
 "services": ["..."], "activities": ["..."], "help_options": ["volunteer","services","goods","donate"], "help_note": "how people can help, as stated by the organisation",
 "requirements": "...", "requirements_date": "YYYY-MM-DD",
 "state": "Uttar Pradesh", "district": "Mathura", "city": "Vrindavan", "address": "...", "pincode": "281121", "lat": null, "lng": null,
 "hours": "...", "phone": "...", "whatsapp": "...", "email": "...", "website": "https://...", "social": {"facebook": "url"},
 "reg_number": "...", "reg_authority": "...", "darpan_id": "...", "certifications": ["12A","80G"],
 "confidence": "confirmed|lead",
 "sources": [{"name": "Official website", "url": "https://...", "retrieved": "2026-12-11", "fields": ["phone","address"]}]}
Also return in your final message: how many records, how many confirmed vs lead, which sources blocked you or had unclear licences, and what you did NOT manage to cover. Keep the final message short.
