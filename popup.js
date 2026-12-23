const n = document.getElementById("n");
chrome.storage.local.get({ total: 0 }, ({ total }) => (n.textContent = total));
document.getElementById("reset").onclick = () => chrome.storage.local.set({ total: 0 }, () => (n.textContent = 0));
