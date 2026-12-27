import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import './master-frontend.css'

// Some browser translation/currency helpers can serialize their injected span
// as literal text. Normalize that text back to a plain currency value.
const repairCurrencyMarkup = (root) => {
  const pattern = /\$<span\s+data-currency-value>([\d,]+)<\/span>/g;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let node;
  while ((node = walker.nextNode())) nodes.push(node);
  nodes.forEach((textNode) => {
    if (pattern.test(textNode.nodeValue)) {
      pattern.lastIndex = 0;
      textNode.nodeValue = textNode.nodeValue.replace(pattern, '$$$1');
    }
  });
};

const rootElement = document.getElementById('root');
const currencyObserver = new MutationObserver(() => repairCurrencyMarkup(rootElement));
currencyObserver.observe(rootElement, { childList: true, subtree: true, characterData: true });
repairCurrencyMarkup(rootElement);

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
