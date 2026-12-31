import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import './master-frontend.css'
import './ui/system.css'
import './ui/shell.css'
import './ui/entry.css'
import './ui/overview.css'
import './ui/modules.css'
import './ui/scenes.css'

// Some browser translation/currency helpers can serialize their injected span
// as literal text. Normalize that text back to a plain currency value.
const repairCurrencyMarkup = (root) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) repairText(walker.currentNode);
};

const rootElement = document.getElementById('root');
const currencyObserver = new MutationObserver(changes => {
  for (const change of changes) {
    for (const node of change.addedNodes) {
      if (node.nodeType === Node.ELEMENT_NODE) repairCurrencyMarkup(node);
      else if (node.nodeType === Node.TEXT_NODE) repairText(node);
    }
    if (change.type === 'characterData') repairText(change.target);
  }
});
function repairText(node) {
  const next = node.nodeValue.replace(/\$<span\s+data-currency-value>([\d,]+)<\/span>/g, (_, amount) => '$'+amount);
  if (node.nodeValue !== next) node.nodeValue = next;
}
currencyObserver.observe(rootElement, { childList: true, subtree: true, characterData: true });
repairCurrencyMarkup(rootElement);

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
