// The page for event organizers: copying a bio. It copies the words without the links, so they paste cleanly into a program.
for (const button of document.querySelectorAll("[data-copy]")) {
  const bio = document.getElementById(button.dataset.copy),
    status = button.nextElementSibling;
  button.addEventListener("click", async () => {
    const words = [...bio.children].map((p) => p.textContent.trim().replace(/\s+/g, " ")).join("\n\n");
    try {
      await navigator.clipboard.writeText(words);
      status.textContent = "Copied. Paste it anywhere.";
    } catch {
      getSelection().selectAllChildren(bio);
      status.textContent = "It's selected, so you can copy it now.";
    }
  });
  button.parentElement.hidden = false;
}
