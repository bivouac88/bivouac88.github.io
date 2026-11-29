
// Chargement du CSS nécessaire à la visite guidée.
const stylesheet = document.createElement("link");
stylesheet.rel = "stylesheet";
stylesheet.href = new URL("../css/widget.css", import.meta.url);
document.head.appendChild(stylesheet);

// La visite guidée est gérée par un seul moteur : assistant-bivouac88/js/tour.js,
// chargé par commun.js sur toutes les pages. Il écoute déjà « b88:start-tour ».
