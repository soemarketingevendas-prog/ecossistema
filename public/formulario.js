// Mostra o formulário de uma campanha no lugar onde este código foi colado, e leva junto a origem do anúncio.
(() => {
  const tag = document.currentScript;
  const codigo = tag && tag.getAttribute("data-formulario");
  if (!codigo) return;
  const site = new URL(tag.src).origin;
  const DO_ANUNCIO =
    /^(utm_(source|medium|campaign|content|term)|fbclid|gclid|gbraid|wbraid|ttclid)$/;
  const dados = new URLSearchParams();
  new URLSearchParams(location.search).forEach((v, k) => {
    if (DO_ANUNCIO.test(k)) dados.set(k, v);
  });
  dados.set("pagina", location.origin + location.pathname);
  if (document.referrer && new URL(document.referrer).host !== location.host)
    dados.set("referencia", document.referrer.split(/[?#]/)[0]);
  const moldura = document.createElement("iframe");
  moldura.src = `${site}/f/${encodeURIComponent(codigo)}?${dados}`;
  moldura.title = "Formulário";
  moldura.style.cssText = "width:100%;height:600px;border:0;display:block";
  addEventListener("message", (e) => {
    if (e.source !== moldura.contentWindow || e.origin !== site) return;
    const altura = Number(e.data && e.data.altura);
    if (altura > 0 && altura < 10000) moldura.style.height = `${Math.ceil(altura)}px`;
  });
  tag.after(moldura);
})();
