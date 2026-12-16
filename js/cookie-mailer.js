// Cookie-Banner
document.addEventListener('DOMContentLoaded', () => {
    const cookieBanner = document.getElementById('cookie-banner');
    const acceptCookies = document.getElementById('accept-cookies');
    const rejectCookies = document.getElementById('reject-cookies');
    if (!cookieBanner || !acceptCookies || !rejectCookies) return;

    if (localStorage.getItem('cookieConsent') === null) {
        cookieBanner.style.display = 'flex';
    } else {
        cookieBanner.classList.add('d-none');
    }

    const decide = (value) => () => {
        localStorage.setItem('cookieConsent', value);
        cookieBanner.classList.add('d-none');
    };
    acceptCookies.addEventListener('click', decide('accepted'));
    rejectCookies.addEventListener('click', decide('rejected'));

    // Honeypot + Startzeit in jedes Formular einbauen
    document.querySelectorAll('form[onsubmit*="sendMail"]').forEach((form) => {
        const hp = document.createElement('input');
        hp.type = 'text';
        hp.name = '_gotcha';
        hp.tabIndex = -1;
        hp.autocomplete = 'off';
        hp.setAttribute('aria-hidden', 'true');
        hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0;';
        form.appendChild(hp);
        form.dataset.started = Date.now();
    });
});

// Texte je nach Sprache
const MAIL_TEXT = {
    sr: { error: 'Došlo je do greške. Pokušajte ponovo ili nas pozovite: +381 66 269 269.', empty: 'Molimo popunite ime i e-mail.' },
    de: { error: 'Es ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder rufen Sie uns an: +381 66 269 269.', empty: 'Bitte Name und E-Mail ausfüllen.' },
    en: { error: 'Something went wrong. Please try again or call us: +381 66 269 269.', empty: 'Please fill in your name and email.' },
};

// Kontaktformular
function sendMail(event) {
    event.preventDefault();
    const form = event.target;
    const lang = (document.documentElement.lang || 'sr').slice(0, 2);
    const t = MAIL_TEXT[lang] || MAIL_TEXT.sr;

    // Fehler-Box suchen oder anlegen (fehlte auf einigen Seiten → Absturz)
    let errorBox = form.querySelector('.form-error');
    if (!errorBox) {
        errorBox = document.createElement('div');
        errorBox.className = 'form-error text-danger mt-3';
        errorBox.setAttribute('role', 'alert');
        form.appendChild(errorBox);
    }
    const showError = (msg) => { errorBox.textContent = msg; errorBox.style.display = 'block'; };
    errorBox.style.display = 'none';

    const data = new FormData(form);

    // Bot-Schutz: Honeypot gefüllt oder in < 3 Sekunden abgeschickt
    if (data.get('_gotcha') || Date.now() - Number(form.dataset.started || 0) < 3000) return;

    // Leere Anfragen verhindern
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    if (!name || !email) { showError(t.empty); return; }

    data.append('_language', lang);
    data.append('_page', location.pathname);

    const button = form.querySelector('[type="submit"]');
    if (button) button.disabled = true;

    fetch('https://formspree.io/f/mldbkaoo', {
        method: 'POST',
        body: data,
        headers: { Accept: 'application/json' },
    })
        .then((response) => {
            if (!response.ok) throw new Error('HTTP ' + response.status);
            window.location.href = './send_mail.html';
        })
        .catch(() => {
            showError(t.error);
            if (button) button.disabled = false;
        });
}
