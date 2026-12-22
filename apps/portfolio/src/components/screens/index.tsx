import type { ReactNode } from 'react';
import type { FeatureId } from '@/lib/content';
import { Card, Disc, Header, Icon, Img, Screen, Sub, TabBar, Title, C } from './ui';

/*
 * Recreations of the app's screens, built from the app's own artwork, colours and wording.
 * They are NOT device screenshots (see docs/ASSETS.md). Values shown (distances, counts) are illustrative.
 * To use a real screenshot instead, add public/screens/<id>.webp and list it in lib/screenshots.ts.
 */

function Tile({ icon, title, sub, art, w = '40%', bg, dark }: { icon: string; title: string; sub: string; art?: string; w?: string; bg: string; dark?: boolean }) {
  return (
    <div style={{ flex: 1, minHeight: 124, borderRadius: 24, padding: 12, position: 'relative', overflow: 'hidden', background: bg }}>
      {art ? <Img src={art} style={{ right: 0, bottom: 0, width: w }} /> : null}
      <div style={{ position: 'relative', display: 'flex', gap: 8 }}>
        <Disc icon={icon} />
        <div style={{ flex: 1, paddingTop: 2 }}>
          <Title size={16} color={dark ? '#FFF8F0' : C.heading}>{title}</Title>
          <div style={{ marginTop: 4, fontSize: 13, lineHeight: 1.35, color: dark ? 'rgba(255,248,240,.9)' : C.sub }}>{sub}</div>
        </div>
      </div>
    </div>
  );
}

function Yatra() {
  return (
    <Screen>
      <Header title="My Brij Journey" sub="Recording your parikrama" />
      <Card style={{ padding: 20, textAlign: 'center', marginTop: 4 }}>
        <Img src="tile-journey" style={{ right: 0, bottom: 0, width: '34%', opacity: 0.9 }} />
        <div style={{ position: 'relative' }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: C.sub }}>Distance</div>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1, color: C.heading, letterSpacing: -1 }}>2.4<span style={{ fontSize: 26 }}> km</span></div>
          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center', gap: 28, fontSize: 13, color: C.sub }}>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="clock" size={16} />41 min</span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="pin" size={16} />GPS good</span>
          </div>
        </div>
      </Card>
      <Card style={{ height: 250, padding: 0, background: '#F7EDE0' }}>
        <svg viewBox="0 0 350 250" width="350" height="250" aria-hidden="true">
          <path d="M40 200 C 70 120, 120 190, 160 120 S 240 60, 300 70" fill="none" stroke="#C9A98E" strokeWidth="3" strokeDasharray="1 8" strokeLinecap="round" />
          <path d="M40 200 C 70 120, 120 190, 160 120 S 220 80, 250 90" fill="none" stroke={C.primary} strokeWidth="5" strokeLinecap="round" />
          <circle cx="40" cy="200" r="7" fill="#fff" stroke={C.primary} strokeWidth="3" />
          <circle cx="250" cy="90" r="9" fill={C.primary} /><circle cx="250" cy="90" r="16" fill={C.primary} opacity=".18" />
        </svg>
        <div style={{ position: 'absolute', left: 14, bottom: 12, fontSize: 12, color: C.sub, fontFamily: 'var(--font-sans)' }}>Path drawn from your own GPS points</div>
      </Card>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1, height: 56, borderRadius: 28, background: C.sand, display: 'grid', placeItems: 'center', fontWeight: 700, color: C.heading, fontFamily: 'var(--font-sans)' }}>Pause</div>
        <div style={{ flex: 1, height: 56, borderRadius: 28, background: C.primary, display: 'grid', placeItems: 'center', fontWeight: 700, color: '#FFF8F0', fontFamily: 'var(--font-sans)' }}>Finish</div>
      </div>
      <TabBar active={2} />
    </Screen>
  );
}

function Parivar() {
  const rows = ['Morning satsang', 'Seva on Saturdays', 'Bhajan evenings'];
  return (
    <Screen>
      <Header title="My Brij Parivar" back={false} />
      <div style={{ position: 'relative', height: 150, borderRadius: 24, overflow: 'hidden', background: 'linear-gradient(135deg,#8C1F30,#5A1220)' }}>
        <Img src="tile-parivar" style={{ right: 0, bottom: 0, width: '60%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg,#5A1220 25%,rgba(90,18,32,0) 80%)' }} />
        <div style={{ position: 'absolute', left: 16, bottom: 16, maxWidth: '55%' }}>
          <div style={{ fontWeight: 700, fontSize: 22, lineHeight: 1.15, color: '#FFF8F0' }}>Find your Brij family</div>
          <div style={{ fontSize: 13, color: '#FFF8F0', opacity: 0.92, marginTop: 4 }}>Connect with devotees in your city.</div>
        </div>
      </div>
      <div style={{ height: 48, borderRadius: 24, background: C.card, boxShadow: '0 1px 3px rgba(48,36,31,.1)', display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', color: C.sub, fontFamily: 'var(--font-sans)', fontSize: 14 }}>
        <Icon name="search" size={18} color={C.sub} />Find your spiritual community
      </div>
      <div style={{ display: 'flex', gap: 8, fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600 }}>
        <span style={{ padding: '8px 16px', borderRadius: 20, background: C.primary, color: '#FFF8F0' }}>Discover</span>
        <span style={{ padding: '8px 16px', borderRadius: 20, background: C.sand, color: C.heading }}>My groups</span>
        <span style={{ padding: '8px 16px', borderRadius: 20, background: C.sand, color: C.heading }}>All cities</span>
      </div>
      <Title size={18}>Communities near you</Title>
      {rows.map((r) => (
        <Card key={r} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12 }}>
          <Disc icon="users" size={52} bg={C.soft} />
          <div style={{ flex: 1 }}><Title size={16}>{r}</Title><Sub>Your city</Sub></div>
          <span style={{ padding: '7px 16px', borderRadius: 18, border: `1.5px solid ${C.primary}`, color: C.primary, fontWeight: 700, fontSize: 13, fontFamily: 'var(--font-sans)' }}>Join</span>
        </Card>
      ))}
      <TabBar active={3} />
    </Screen>
  );
}

function Seva() {
  const cats = ['Animal welfare', 'Food', 'Elderly care', 'Rural dev.'];
  const orgs = [['Gaushala', 'Mathura'], ['Hospital', 'Vrindavan'], ['Food seva', 'Vrindavan']];
  return (
    <Screen>
      <Header title="Meri Seva" sub="Serve Brij, in your own way" />
      <div style={{ position: 'relative', height: 140, borderRadius: 24, overflow: 'hidden', background: 'linear-gradient(135deg,#8C1F30,#5A1220)' }}>
        <Img src="seva-cow" style={{ right: 0, bottom: 0, width: '52%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg,#5A1220 28%,rgba(90,18,32,0) 75%)' }} />
        <div style={{ position: 'absolute', left: 16, top: 22, maxWidth: '55%', color: '#FFF8F0' }}>
          <div style={{ fontStyle: 'italic', fontWeight: 700, fontSize: 21, lineHeight: 1.15 }}>Seva hi Brij Bhakti hai</div>
          <div style={{ width: 90, height: 1, background: '#E6C885', margin: '8px 0' }} />
          <div style={{ fontSize: 12, opacity: 0.9 }}>Service is devotion in Brij.</div>
        </div>
      </div>
      <div style={{ height: 46, borderRadius: 23, background: C.card, boxShadow: '0 1px 3px rgba(48,36,31,.1)', display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', color: C.sub, fontFamily: 'var(--font-sans)', fontSize: 14 }}>
        <Icon name="search" size={18} color={C.sub} />Search organisations
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        {[['Volunteer', 'users'], ['Services', 'flower'], ['Goods', 'heart'], ['Donate', 'heart']].map(([n, i]) => (
          <div key={n} style={{ flex: 1, background: C.soft, borderRadius: 18, padding: '12px 4px', textAlign: 'center' }}>
            <div style={{ display: 'grid', placeItems: 'center', marginBottom: 6 }}><Icon name={i} size={22} /></div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.heading, fontFamily: 'var(--font-sans)' }}>{n}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Title size={18}>Categories</Title><span style={{ fontSize: 13, color: C.primary, fontWeight: 700, fontFamily: 'var(--font-sans)' }}>See all</span></div>
      <div style={{ display: 'flex', gap: 10 }}>
        {cats.map((c) => (
          <div key={c} style={{ width: 76, textAlign: 'center' }}>
            <div style={{ width: 58, height: 58, borderRadius: 29, background: C.sand, margin: '0 auto 6px', display: 'grid', placeItems: 'center' }}><Icon name="heart" size={24} /></div>
            <div style={{ fontSize: 11, lineHeight: 1.2, color: C.heading, fontWeight: 600, fontFamily: 'var(--font-sans)' }}>{c}</div>
          </div>
        ))}
      </div>
      <Title size={18}>Brij organisations</Title>
      {orgs.map(([a, b]) => (
        <Card key={a} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12 }}>
          <Disc icon="heart" size={46} bg={C.soft} />
          <div style={{ flex: 1 }}><Title size={15}>{a}</Title><Sub>{b}</Sub></div>
          <Icon name="right" color={C.sub} />
        </Card>
      ))}
    </Screen>
  );
}

function Shravan() {
  const items = [['Mansi Ganga', 'mansi-ganga'], ['Radha Kund', 'radha-kund']];
  return (
    <Screen>
      <Header title="Brij Shravan" sub="Stories of the places you pass" back={false} />
      <div style={{ display: 'flex', gap: 8, fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600 }}>
        <span style={{ padding: '8px 18px', borderRadius: 20, background: C.primary, color: '#FFF8F0' }}>Stories</span>
        <span style={{ padding: '8px 18px', borderRadius: 20, background: C.sand, color: C.heading }}>Bhakti Sangrah</span>
      </div>
      <div style={{ position: 'relative', height: 240, borderRadius: 28, overflow: 'hidden' }}>
        <img src="/img/story-giriraj.webp" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(69,31,40,0) 35%,rgba(69,31,40,.92) 100%)' }} />
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 16, color: '#FFF8F0', display: 'flex', alignItems: 'flex-end', gap: 12 }}>
          <div style={{ flex: 1 }}><div style={{ fontSize: 12, opacity: 0.85, fontFamily: 'var(--font-sans)' }}>Featured story</div><div style={{ fontWeight: 700, fontSize: 24 }}>Giriraj</div><div style={{ fontSize: 13, opacity: 0.9 }}>Govardhan · About 4 min</div></div>
          <span style={{ width: 52, height: 52, borderRadius: 26, background: 'linear-gradient(135deg,#F7E5B0,#E2BC6C)', display: 'grid', placeItems: 'center' }}><Icon name="play" color="#5A1220" size={22} /></span>
        </div>
      </div>
      <Title size={18}>Recently heard</Title>
      {items.map(([n, a]) => (
        <Card key={n} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10 }}>
          <img src={`/img/story-${a}.webp`} alt="" style={{ width: 64, height: 64, borderRadius: 16, objectFit: 'cover' }} />
          <div style={{ flex: 1 }}><Title size={16}>{n}</Title><Sub>Read aloud · About 3 min</Sub></div>
          <Disc icon="play" size={40} bg={C.soft} />
        </Card>
      ))}
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 96, height: 62, borderRadius: 31, background: C.primary, display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px', color: '#FFF8F0' }}>
        <img src="/img/story-giriraj.webp" alt="" style={{ width: 42, height: 42, borderRadius: 21, objectFit: 'cover' }} />
        <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 15 }}>Giriraj</div><div style={{ fontSize: 12, opacity: 0.85 }}>Now reading aloud</div></div>
        <Icon name="pause" color="#FFF8F0" size={22} />
      </div>
      <TabBar active={0} />
    </Screen>
  );
}

function Passport() {
  const stamps = ['stamp-banke-bihari', 'stamp-janmabhoomi', 'stamp-mansi-ganga', 'stamp-daan-ghati'];
  return (
    <Screen>
      <Header title="Brij Yatra Passport" sub="My sacred memories" />
      <div style={{ position: 'relative', height: 170, borderRadius: 24, overflow: 'hidden', background: 'linear-gradient(135deg,#F5E8DB,#EFDDCC)' }}>
        <Img src="passport" style={{ right: 0, bottom: 0, width: '62%' }} />
        <div style={{ position: 'absolute', left: 16, top: 18, maxWidth: '42%' }}><div style={{ fontWeight: 700, fontSize: 22, color: C.heading, lineHeight: 1.15 }}>My sacred memories</div><div style={{ fontSize: 12, color: C.sub, marginTop: 6 }}>Personal memories, not official proof of darshan.</div></div>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        {[['Places visited', '3 / 9'], ['Journeys', '2'], ['Completion', '33%']].map(([a, b]) => (
          <Card key={a} style={{ flex: 1, padding: 12, textAlign: 'center' }}>
            <div style={{ fontWeight: 700, fontSize: 22, color: C.primary }}>{b}</div>
            <div style={{ fontSize: 11, color: C.sub, fontFamily: 'var(--font-sans)' }}>{a}</div>
          </Card>
        ))}
      </div>
      <Title size={18}>My collected stamps</Title>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {stamps.map((s, i) => (
          <Card key={s} style={{ padding: 14, display: 'grid', placeItems: 'center', opacity: i > 1 ? 0.45 : 1 }}>
            <img src={`/img/${s}.webp`} alt="" style={{ width: 112, height: 112, objectFit: 'contain' }} />
          </Card>
        ))}
      </div>
      <TabBar active={0} />
    </Screen>
  );
}

function Sankalp() {
  const n = 27;
  const beads = Array.from({ length: 36 }, (_, i) => i);
  return (
    <Screen bg="#FBEFE3">
      <Header title="Naam Jap" sub="Daily naam jap (108)" />
      <div style={{ display: 'flex', gap: 8, fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600 }}>
        {['Radha', 'Krishna', 'Ram', 'Shiv'].map((x, i) => (
          <span key={x} style={{ padding: '8px 14px', borderRadius: 20, background: i === 0 ? C.primary : C.sand, color: i === 0 ? '#FFF8F0' : C.heading }}>{x}</span>
        ))}
      </div>
      <div style={{ position: 'relative', width: 330, height: 330, margin: '6px auto 0' }}>
        <svg width="330" height="330" viewBox="0 0 330 330" aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
          {beads.map((i) => {
            const a = (i / beads.length) * Math.PI * 2 - Math.PI / 2;
            return <circle key={i} cx={+(165 + 152 * Math.cos(a)).toFixed(2)} cy={+(165 + 152 * Math.sin(a)).toFixed(2)} r="6" fill={i < (n / 108) * beads.length ? C.primary : '#E9D3CF'} />;
          })}
        </svg>
        <div style={{ position: 'absolute', inset: 34, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%,#FFF4E4,#F6D9B4 70%)', boxShadow: '0 20px 50px rgba(216,139,57,.35)', display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div>
            <div className="font-display" style={{ fontSize: 64, fontWeight: 700, color: C.heading, lineHeight: 1.1 }}>राधा</div>
            <div style={{ fontSize: 15, color: C.sub, marginTop: 4 }}>Radha</div>
            <div style={{ fontSize: 40, fontWeight: 700, color: C.primary, marginTop: 6 }}>{n}</div>
            <div style={{ fontSize: 12, color: C.sub, fontFamily: 'var(--font-sans)' }}>Tap to chant</div>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        {[['Today', '27'], ['Malas', '0'], ['Lifetime', '135']].map(([a, b]) => (
          <Card key={a} style={{ flex: 1, padding: 12, textAlign: 'center' }}><div style={{ fontWeight: 700, fontSize: 20, color: C.heading }}>{b}</div><div style={{ fontSize: 11, color: C.sub, fontFamily: 'var(--font-sans)' }}>{a}</div></Card>
        ))}
      </div>
    </Screen>
  );
}

function Bhakti() {
  const rows = [['Hanuman Chalisa', 'Hanuman · Chalisa'], ['Shri Krishna Aarti', 'Krishna · Aarti'], ['Gayatri Mantra', 'Devi · Mantra'], ['Shri Radha Chalisa', 'Radha · Chalisa']];
  return (
    <Screen>
      <Header title="Bhakti Sangrah" sub="Mantras, aartis, chalisas and prayers" />
      <div style={{ height: 46, borderRadius: 23, background: C.card, boxShadow: '0 1px 3px rgba(48,36,31,.1)', display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', color: C.sub, fontFamily: 'var(--font-sans)', fontSize: 14 }}>
        <Icon name="search" size={18} color={C.sub} />Search prayers
      </div>
      <div style={{ display: 'flex', gap: 8, fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600 }}>
        {['All', 'Aarti', 'Chalisa', 'Mantra'].map((x, i) => <span key={x} style={{ padding: '8px 16px', borderRadius: 20, background: i === 0 ? C.primary : C.sand, color: i === 0 ? '#FFF8F0' : C.heading }}>{x}</span>)}
      </div>
      {rows.map(([a, b], i) => (
        <Card key={a} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10 }}>
          <img src={`/img/${['tulsi', 'flute', 'lotus-pink', 'feather'][i]}.webp`} alt="" style={{ width: 62, height: 62, borderRadius: 16, objectFit: 'contain', background: C.soft, padding: 6 }} />
          <div style={{ flex: 1 }}><Title size={16}>{a}</Title><Sub>{b}</Sub></div>
          <Icon name="right" color={C.sub} />
        </Card>
      ))}
      <TabBar active={0} />
    </Screen>
  );
}

function Bhajan() {
  return (
    <Screen>
      <Header title="Mera Bhajan" sub="Your voice, your devotion, your bhajan." back={false} />
      <div style={{ position: 'relative', height: 250, borderRadius: 28, overflow: 'hidden', background: 'linear-gradient(160deg,#8C1F30,#451F28)', display: 'grid', placeItems: 'center' }}>
        <Img src="flute" style={{ right: 12, bottom: 18, width: '46%', opacity: 0.9 }} />
        <div style={{ textAlign: 'center', color: '#FFF8F0' }}>
          <span style={{ width: 92, height: 92, borderRadius: 46, margin: '0 auto 12px', background: 'linear-gradient(135deg,#F7E5B0,#E2BC6C)', display: 'grid', placeItems: 'center', boxShadow: '0 0 0 12px rgba(247,229,176,.18)' }}><Icon name="mic" size={40} color="#5A1220" /></span>
          <div style={{ fontWeight: 700, fontSize: 20 }}>Record a new bhajan</div>
          <div style={{ fontSize: 13, opacity: 0.85 }}>Ready to record</div>
        </div>
      </div>
      <Title size={18}>How it works</Title>
      {['Record your voice.', 'Choose the style of your bhajan.', 'Listen to your beautiful bhajan.'].map((t, i) => (
        <Card key={t} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12 }}>
          <span style={{ width: 36, height: 36, borderRadius: 18, background: C.soft, color: C.primary, fontWeight: 700, display: 'grid', placeItems: 'center' }}>{i + 1}</span>
          <div style={{ fontSize: 15, color: C.heading, fontWeight: 600 }}>{t}</div>
        </Card>
      ))}
      <Sub>You do not need any instrument.</Sub>
      <TabBar active={0} />
    </Screen>
  );
}

const MAP: Record<Exclude<FeatureId, never>, () => ReactNode> = {
  yatra: Yatra, parivar: Parivar, seva: Seva, shravan: Shravan, passport: Passport, sankalp: Sankalp, bhakti: Bhakti, bhajan: Bhajan,
};
export function AppScreen({ id }: { id: FeatureId }) {
  const S = MAP[id];
  return <S />;
}
export { Tile };
