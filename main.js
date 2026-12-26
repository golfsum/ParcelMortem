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
