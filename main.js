const share = document.querySelector('#share');
const status = document.querySelector('#share-status');
share.addEventListener('click', async () => {
  const url = 'https://parcelmortem.com/';
  const data = { title: 'ParcelMortem', text: 'Signature required. Survival optional.', url };
  try {
    if (navigator.share) { await navigator.share(data); return; }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
    } else {
      const field = document.createElement('textarea');
      field.value = url;
      field.style.position = 'fixed'; field.style.opacity = 0;
      document.body.append(field); field.select();
      const copied = document.execCommand('copy'); field.remove();
      if (!copied) throw new Error('Copy unavailable');
    }
    status.textContent = 'Link copied. Thanks for sharing!';
  } catch (error) {
    if (error.name === 'AbortError') return;
    status.textContent = 'Share this address: parcelmortem.com';
  }
});

const form = document.querySelector('#waitlist-form');
const message = document.querySelector('#waitlist-message');
const submit = form.querySelector('button[type="submit"]');
const removal = document.querySelector('#waitlist-removal');
const removalLink = document.querySelector('#waitlist-removal-link');
const unsubscribePanel = document.querySelector('#unsubscribe-panel');
const unsubscribeButton = document.querySelector('#unsubscribe-button');
const unsubscribeMessage = document.querySelector('#unsubscribe-message');
const receiptPattern = /^[a-f0-9]{64}\.[a-f0-9]{64}$/;
async function waitlistRequest(body) {
  const response = await fetch('/api/waitlist', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.error || 'Something went wrong. Please try again.');
  return result;
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  submit.disabled = true;
  message.textContent = 'Saving your notification request…';
  removal.hidden = true;
  try {
    const data = new FormData(form);
    const result = await waitlistRequest({ email: data.get('email'), consent: data.get('consent') === 'on', website: data.get('website') });
    message.textContent = "You're on the list. We'll email you when the Steam store page is live.";
    if (result.receipt && receiptPattern.test(result.receipt)) {
      removalLink.href = '#unsubscribe=' + result.receipt;
      removal.hidden = false;
    }
    form.reset();
  } catch (error) { message.textContent = error.message || 'Something went wrong. Please try again.'; }
  finally { submit.disabled = false; }
});
function showWaitlistMode() {
  const receipt = location.hash.slice('#unsubscribe='.length);
  const removing = location.hash.startsWith('#unsubscribe=') && receiptPattern.test(receipt);
  form.hidden = removing;
  unsubscribePanel.hidden = !removing;
  if (removing) {
    unsubscribeMessage.textContent = '';
    unsubscribeButton.disabled = false;
    document.querySelector('#release').scrollIntoView();
  }
}
unsubscribeButton.addEventListener('click', async () => {
  const receipt = location.hash.slice('#unsubscribe='.length);
  if (!receiptPattern.test(receipt)) return;
  unsubscribeButton.disabled = true;
  unsubscribeMessage.textContent = 'Removing your email…';
  try {
    await waitlistRequest({ action: 'unsubscribe', receipt });
    unsubscribeMessage.textContent = 'Your email has been removed from the list.';
    removal.hidden = true;
    message.textContent = '';
  } catch (error) {
    unsubscribeMessage.textContent = error.message || 'Please try again.';
    unsubscribeButton.disabled = false;
  }
});
window.addEventListener('hashchange', showWaitlistMode);
showWaitlistMode();

// Accessible screenshot viewer. The image links remain usable without JS.
const galleryDialog = document.querySelector('#gallery-dialog');
const galleryLinks = Array.from(document.querySelectorAll('.gallery-link'));
if (galleryDialog && typeof galleryDialog.showModal === 'function' && galleryLinks.length) {
  const image = document.querySelector('#gallery-image');
  const caption = document.querySelector('#gallery-caption');
  const position = document.querySelector('#gallery-position');
  const close = document.querySelector('#gallery-close');
  let activeIndex = 0;
  let origin = null;
  function showScreenshot(index) {
    activeIndex = (index + galleryLinks.length) % galleryLinks.length;
    const link = galleryLinks[activeIndex];
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    caption.textContent = link.dataset.caption;
    position.textContent = (activeIndex + 1) + ' / ' + galleryLinks.length;
  }
  galleryLinks.forEach((link, index) => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    origin = link;
    showScreenshot(index);
    galleryDialog.showModal();
    close.focus();
  }));
  close.addEventListener('click', () => galleryDialog.close());
  document.querySelector('#gallery-prev').addEventListener('click', () => showScreenshot(activeIndex - 1));
  document.querySelector('#gallery-next').addEventListener('click', () => showScreenshot(activeIndex + 1));
  galleryDialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); showScreenshot(activeIndex - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); showScreenshot(activeIndex + 1); }
  });
  galleryDialog.addEventListener('close', () => { if (origin) origin.focus(); });
}
