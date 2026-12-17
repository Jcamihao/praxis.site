(function () {
  "use strict";

  /* Menu do celular */
  var botaoMenu = document.querySelector(".topo__menu");
  var nav = document.getElementById("nav-principal");
  if (botaoMenu && nav) {
    botaoMenu.addEventListener("click", function () {
      var aberto = nav.classList.toggle("aberto");
      botaoMenu.setAttribute("aria-expanded", aberto ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("aberto");
        botaoMenu.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* Seção ativa no topo, com a bolha que desliza até o link ativo */
  var links = Array.prototype.slice.call(document.querySelectorAll(".pilula-nav"));
  var bolha = document.querySelector(".topo__bolha");
  var ativo = null;
  function moverBolha() {
    if (!bolha) return;
    if (!ativo) { bolha.classList.remove("visivel"); return; }
    bolha.style.width = ativo.offsetWidth + "px";
    bolha.style.transform = "translateX(" + ativo.offsetLeft + "px)";
    bolha.classList.add("visivel");
  }
  window.addEventListener("resize", moverBolha);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moverBolha);
  /* Seção ativa pela posição de rolagem: a última seção cujo topo já passou
     da linha de leitura (logo abaixo do topo fixo). Perto do fim da página,
     vale a última seção. */
  var secoes = Array.prototype.slice.call(document.querySelectorAll("main section[id]"));
  var topo = document.querySelector(".topo");
  var pendente = false;
  function atualizarAtivo() {
    pendente = false;
    var linha = (topo ? topo.offsetHeight : 72) + window.innerHeight * 0.25;
    var atual = null;
    secoes.forEach(function (sec) {
      if (sec.getBoundingClientRect().top <= linha) atual = sec;
    });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      atual = secoes[secoes.length - 1];
    }
    var id = atual ? "#" + atual.id : "";
    ativo = null;
    links.forEach(function (a) {
      var eh = a.getAttribute("href") === id;
      a.setAttribute("aria-current", eh ? "true" : "false");
      if (eh) ativo = a;
    });
    moverBolha();
  }
  function agendar() {
    if (!pendente) { pendente = true; window.requestAnimationFrame(atualizarAtivo); }
  }
  window.addEventListener("scroll", agendar, { passive: true });
  window.addEventListener("resize", agendar);
  atualizarAtivo();

  /* "Quero saber quando sai" já escolhe o produto no formulário */
  var selectAssunto = document.getElementById("f-assunto");
  document.querySelectorAll("[data-assunto]").forEach(function (a) {
    a.addEventListener("click", function () {
      if (selectAssunto) selectAssunto.value = a.getAttribute("data-assunto");
    });
  });

  /* Formulário de contato */
  var form = document.getElementById("form-contato");
  if (!form) return;
  var ok = document.getElementById("f-ok");
  var falha = document.getElementById("f-falha");
  var regras = [
    { id: "f-nome", valido: function (v) { return v.trim().length > 1; } },
    { id: "f-email", valido: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()); } },
    { id: "f-msg", valido: function (v) { return v.trim().length >= 10; } }
  ];

  function marcar(campo, valido) {
    var erro = document.getElementById(campo.id + "-erro");
    campo.setAttribute("aria-invalid", valido ? "false" : "true");
    if (erro) {
      erro.hidden = valido;
      if (valido) campo.removeAttribute("aria-describedby");
      else campo.setAttribute("aria-describedby", erro.id);
    }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    ok.hidden = true;
    falha.hidden = true;
    var primeiroInvalido = null;
    regras.forEach(function (r) {
      var campo = document.getElementById(r.id);
      var valido = r.valido(campo.value);
      marcar(campo, valido);
      if (!valido && !primeiroInvalido) primeiroInvalido = campo;
    });
    if (primeiroInvalido) { primeiroInvalido.focus(); return; }

    var botao = form.querySelector("button[type=submit]");
    botao.disabled = true;
    botao.textContent = "Enviando…";
    var dados = {};
    new FormData(form).forEach(function (v, k) { dados[k] = v; });
    var destino = (window.PRAXIS_FORMS || {}).contato || "";

    var envio = destino.indexOf("SEU_ID") !== -1 || !destino
      ? new Promise(function (res) { setTimeout(res, 600); })
      : fetch(destino, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(dados)
        }).then(function (r) { if (!r.ok) throw new Error("falha"); });

    envio.then(function () {
      form.reset();
      ok.hidden = false;
    }).catch(function () {
      falha.hidden = false;
    }).then(function () {
      botao.disabled = false;
      botao.textContent = "Enviar";
    });
  });
})();
