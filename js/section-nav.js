const links = [...document.querySelectorAll(".section-nav a")];
const sections = links.map((link) => document.querySelector(link.hash));

function markCurrentSection() {
  // Just below where a clicked section lands, so short sections still count
  const line = 150;
  const pageBottom = window.scrollY + window.innerHeight;
  const atEnd = pageBottom >= document.documentElement.scrollHeight - 2;
  let current = sections.findLastIndex(
    (section) => section.getBoundingClientRect().top <= line,
  );
  // The last sections are too short to reach the line, so use the clicked one
  if (atEnd) {
    const clicked = links.findIndex((link) => link.hash === location.hash);
    current = clicked >= current ? clicked : sections.length - 1;
  }

  links.forEach((link, index) => {
    if (index === current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}

window.addEventListener("scroll", markCurrentSection, { passive: true });
window.addEventListener("resize", markCurrentSection);
window.addEventListener("hashchange", markCurrentSection);
markCurrentSection();
