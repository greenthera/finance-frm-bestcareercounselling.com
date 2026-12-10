// Start Google Tag Manager (defined in <head>; loads after page load)
if (window.__startAnalytics) window.__startAnalytics();

/* ============================================================
   Semester accordion: all closed by default. On wider screens
   semesters open in row pairs (1 + 2, 3 + 4) so both cards in a
   row stay level; on mobile (one column) only the clicked one opens.
   Opening one closes the rest.
   ============================================================ */
(() => {
  const items = [...document.querySelectorAll('.acc-item')];
  const setOpen = (item, open) => {
    if (!item) return;
    item.classList.toggle('is-open', open);
    item.querySelector('.acc-btn').setAttribute('aria-expanded', String(open));
    item.querySelector('.acc-panel').inert = !open;
  };
  const mobile = window.matchMedia('(max-width: 640px)');
  items.forEach((item, i) => {
    item.querySelector('.acc-btn').addEventListener('click', () => {
      const partner = mobile.matches ? null : items[i ^ 1]; // 0<->1, 2<->3
      const opening = !item.classList.contains('is-open');
      items.forEach(other => { if (other !== item && other !== partner) setOpen(other, false); });
      setOpen(item, opening);
      setOpen(partner, opening);
    });
  });
})();

/* ============================================================
   Enquiry form → Google Form → Google Sheet
   ============================================================ */
// One common form for every landing page; PROGRAM_NAME tells them apart in the sheet
const GOOGLE_FORM_ACTION = "https://docs.google.com/forms/d/e/1FAIpQLSdgll-m3wntZYlBg1wT3-lOfcS7N-9aBcyXaRmBD7cjU-ORmA/formResponse";
const PROGRAM_NAME = "PGDM Applied Finance + FRM + EY";
const FORM_FIELDS = {
  name:          "entry.2107460560", // Full Name
  mobile:        "entry.250000838",  // Mobile Number
  email:         "entry.1240051480", // Email Address
  qualification: "entry.876964505",  // Graduation
  program:       "entry.1914365715", // Program
  source:        "entry.915367877",  // Source (UTM / ad / referrer)
  page:          "entry.1277223238", // Page URL
  consent:       "entry.1389984059", // Consent
  note:          "entry.1252288678"  // Note (extra fields that only some landing pages have)
};

const WHATSAPP_NUMBER = "918758175187"; // country code + number, digits only

const form = document.getElementById('enqForm');
const submitBtn = document.getElementById('submitBtn');
const formMsg = document.getElementById('formMsg');
const consentBox = document.getElementById('consent');
const mobileInput = document.getElementById('mobile');
const BTN_TEXT = submitBtn.textContent;
let sending = false;

// The button only works once the T&C box is ticked
const syncButton = () => { if (!sending) submitBtn.disabled = !consentBox.checked; };
consentBox.addEventListener('change', syncButton);
syncButton(); // covers a browser that restores the tick on reload

mobileInput.addEventListener('input', () => {
  mobileInput.value = mobileInput.value.replace(/\D/g, '').slice(0, 10);
});

const checks = {
  name:          el => el.value.trim().length >= 2,
  mobile:        el => /^[6-9]\d{9}$/.test(el.value.trim()),
  email:         el => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim()),
  qualification: el => el.value !== '',
  consent:       el => el.checked
};

function setInvalid(input, invalid) {
  input.classList.toggle('bad', invalid);
  input.setAttribute('aria-invalid', String(invalid));
  input.closest('.field').classList.toggle('show-err', invalid);
}

function validate() {
  let firstBad = null;
  for (const id in checks) {
    const input = document.getElementById(id);
    const invalid = !checks[id](input);
    setInvalid(input, invalid);
    if (invalid && !firstBad) firstBad = input;
  }
  if (firstBad) firstBad.focus();
  return !firstBad;
}

// Clear an error as soon as the field becomes valid
Object.keys(checks).forEach(id => {
  const input = document.getElementById(id);
  const evt = (input.tagName === 'SELECT' || input.type === 'checkbox') ? 'change' : 'input';
  input.addEventListener(evt, () => { if (checks[id](input)) setInvalid(input, false); });
});

function getSource() {
  const p = new URLSearchParams(location.search);
  const utm = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
    .filter(k => p.get(k))
    .map(k => `${k}=${p.get(k)}`);
  if (utm.length) return utm.join(' | ');
  if (p.get('fbclid')) return 'Facebook / Instagram (fbclid)';
  if (p.get('gclid')) return 'Google Ads (gclid)';
  if (document.referrer) {
    try { return 'Referrer: ' + new URL(document.referrer).hostname; } catch (_) {}
  }
  return 'Direct';
}

// Google doesn't let another site read the reply ("no-cors"),
// so success means the request reached Google.
function sendToGoogleForm(lead) {
  const body = new URLSearchParams();
  for (const key in FORM_FIELDS) {
    if (FORM_FIELDS[key]) body.append(FORM_FIELDS[key], lead[key]);
  }
  const request = fetch(GOOGLE_FORM_ACTION, { method: 'POST', mode: 'no-cors', body });
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 12000));
  return Promise.race([request, timeout]);
}

function showMessage(type, text) {
  formMsg.className = `form-msg ${type}`;
  formMsg.textContent = text;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending) return;
  formMsg.className = 'form-msg';
  formMsg.textContent = '';
  if (form.querySelector('.hp').value) return; // bot trap
  if (!validate()) return;

  if (!GOOGLE_FORM_ACTION) {
    showMessage('fail', 'This form is not connected yet. Call or WhatsApp +91 87581 75187 for programme details.');
    return;
  }

  const lead = {
    name: document.getElementById('name').value.trim(),
    mobile: '+91' + mobileInput.value.trim(),
    email: document.getElementById('email').value.trim(),
    qualification: document.getElementById('qualification').value,
    program: PROGRAM_NAME,
    source: getSource(),
    page: location.origin + location.pathname,
    consent: 'Agreed to T&C and marketing contact on ' +
      new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
    note: '' // no extra fields on this page; elsewhere: 'City: Surat\nWork Experience: 3 years'
  };

  const waText =
    'Hi, I want details about the PGDM in Applied Finance + FRM® + EY programme.\n' +
    'Name: ' + lead.name + '\n' +
    'Mobile: ' + lead.mobile + '\n' +
    'Email: ' + lead.email + '\n' +
    'Graduation: ' + lead.qualification;
  const waUrl = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(waText);

  // Open the tab now, inside the click, so browsers don't block it as a popup.
  // It shows a short note until the enquiry is saved, then switches to WhatsApp.
  let waWin = null;
  try {
    waWin = window.open('', '_blank');
    if (waWin) {
      waWin.document.write('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Opening WhatsApp…</title><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;height:100vh;margin:0;color:#142230"><p>Opening WhatsApp…</p></body>');
      waWin.document.close();
    }
  } catch (_) { waWin = null; }

  sending = true;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Sending…';

  try {
    await sendToGoogleForm(lead);
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'generate_lead', form_name: 'pgdm_frm_enquiry' });

    if (waWin && !waWin.closed) waWin.location.href = waUrl;

    // Swap the form for the thank-you panel
    document.getElementById('doneTitle').textContent = `Thank you, ${lead.name.split(' ')[0]}!`;
    document.getElementById('doneWa').href = waUrl;
    form.reset();
    form.hidden = true;
    const done = document.getElementById('enqDone');
    done.hidden = false;
    done.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    document.getElementById('doneTitle').focus({ preventScroll: true });
  } catch (_) {
    if (waWin && !waWin.closed) waWin.close();
    showMessage('fail', "Your details weren't sent. Check your internet connection and tap Get Programme Details again.");
  } finally {
    sending = false;
    submitBtn.textContent = BTN_TEXT;
    syncButton();
  }
});

/* ============================================================
   Assessment pie: sweep open once, when it scrolls into view
   ============================================================ */
(() => {
  const pie = document.querySelector('.pie');
  if (!pie || !('IntersectionObserver' in window)) return; // stays fully drawn
  pie.classList.add('is-waiting');
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    pie.classList.remove('is-waiting');
    observer.disconnect();
  }, { threshold: .5 });
  observer.observe(pie);
})();

/* ============================================================
   Jump menu on tablet and mobile: hamburger open / close
   ============================================================ */
(() => {
  const nav = document.querySelector('.jump');
  const toggle = nav && nav.querySelector('.jump-toggle');
  if (!toggle) return;
  const list = nav.querySelector('.jump-list');
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  const setOpen = open => toggle.setAttribute('aria-expanded', String(open));

  toggle.addEventListener('click', () => {
    setOpen(!isOpen());
    if (!isOpen()) return;
    // If the bar is still low on the screen, scroll just enough to show every link
    const bar = nav.getBoundingClientRect();
    const hidden = bar.bottom + list.offsetHeight - window.innerHeight;
    if (hidden > 0) window.scrollBy({ top: Math.min(hidden, Math.max(bar.top, 0)) });
  });
  nav.addEventListener('click', event => { if (event.target.closest('a')) setOpen(false); });
  document.addEventListener('click', event => { if (!nav.contains(event.target)) setOpen(false); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });
})();

/* ============================================================
   Jump menu: mark the link for the section in view
   ============================================================ */
(() => {
  const links = [...document.querySelectorAll('.jump-list a')];
  if (!links.length || !('IntersectionObserver' in window)) return;
  const byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  const setCurrent = id => links.forEach(a => a.setAttribute('aria-current', String(a === byId.get(id))));
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        setCurrent(entry.target.id);
        const link = byId.get(entry.target.id);
        const list = link && link.closest('.jump-list');
        if (list && list.scrollWidth > list.clientWidth) {
          const offset = link.getBoundingClientRect().left - list.getBoundingClientRect().left;
          list.scrollLeft += offset - (list.clientWidth - link.offsetWidth) / 2;
        }
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  byId.forEach((_, id) => { const el = document.getElementById(id); if (el) observer.observe(el); });
})();

/* ============================================================
   Share buttons (footer and floating): the device's own share menu (Web Share API),
   or copy the link where the browser doesn't support it
   ============================================================ */
(() => {
  // The canonical link, so ad tracking tags in the visitor's URL aren't passed on
  const data = {
    title: 'PGDM in Applied Finance + FRM® (GARP, USA) + EY',
    text: 'Have a look at this 2-year PGDM in Applied Finance with FRM® and EY certification:',
    url: document.querySelector('link[rel="canonical"]').href
  };

  document.querySelectorAll('.share-btn, .share-fab').forEach(btn => {
    const msg = btn.nextElementSibling; // each button has its own message
    let timer;
    const say = text => {
      clearTimeout(timer);
      msg.textContent = text;
    };

    btn.addEventListener('click', async () => {
      say('');
      if (navigator.share) {
        try {
          await navigator.share(data);
          return;
        } catch (err) {
          // Closed by the visitor, or a share menu is already open
          if (err.name === 'AbortError' || err.name === 'InvalidStateError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(data.url);
        say('Link copied');
        timer = setTimeout(() => say(''), 4000);
      } catch (_) {
        say('Copy this link: ' + data.url);
      }
    });
  });
})();
