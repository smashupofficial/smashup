(function (global) {
  var currentLanguage;
  function getLanguage() {
    if (currentLanguage) return currentLanguage;
    try {
      return localStorage.getItem("smashup_lang") === "en" ? "en" : "it";
    } catch (e) {
      return "it";
    }
  }

  function setLanguage(language) {
    const lang = language === "it" ? "it" : "en";
    currentLanguage = lang;
    try {
      localStorage.setItem("smashup_lang", lang);
    } catch (e) {}

    document.documentElement.lang = lang;
    document.querySelectorAll("[data-en][data-it]").forEach(function (element) {
      element.innerHTML = element.getAttribute("data-" + lang);
    });

    const englishButton = document.getElementById("lang-en");
    const italianButton = document.getElementById("lang-it");
    if (englishButton && italianButton) {
      englishButton.classList.toggle("active", lang === "en");
      italianButton.classList.toggle("active", lang === "it");
      englishButton.setAttribute("aria-pressed", lang === "en");
      italianButton.setAttribute("aria-pressed", lang === "it");
    }

    document.dispatchEvent(new CustomEvent("smashup:lang", { detail: lang }));
  }

  function t(en, it) {
    return getLanguage() === "it" ? it : en;
  }

  global.SmashUpLang = { getLanguage: getLanguage, setLanguage: setLanguage, t: t };
})(window);
