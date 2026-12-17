if (!window.fengbroExportReady) {
  window.fengbroExportReady = true;
  let exportPort;
  window.addEventListener('message', event => {
    if (!event.source && event.data === 'fengbro-export' && event.ports.length) {
      exportPort = event.ports[0];
    }
  });
  const exportFile = async event => {
    const link = event.target.closest('a[download]');
    if (!link || !link.href.startsWith('blob:') || !exportPort) return;
    event.preventDefault();
    try {
      const blob = await (await fetch(link.href)).blob();
      const reader = new FileReader();
      reader.onload = () => exportPort.postMessage(JSON.stringify({
        name: link.download || 'download', type: blob.type, data: reader.result.split(',')[1]
      }));
      reader.onerror = () => alert('下載失敗，請重試。');
      reader.readAsDataURL(blob);
    } catch { alert('下載失敗，請重試。'); }
  };
  document.addEventListener('click', exportFile, true);
  // Subscription, food and bank exports click detached anchors.
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.isConnected && this.hasAttribute('download') && this.href.startsWith('blob:')) {
      this.addEventListener('click', exportFile, {once: true});
    }
    return click.call(this);
  };
}
