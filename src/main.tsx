import { render } from 'preact';
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/figtree/wght.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import { StoreProvider } from './ui/store';
import { App } from './ui/App';
import { registerServiceWorker } from './sw-register';

render(
  <StoreProvider>
    <App />
  </StoreProvider>,
  document.getElementById('app') as HTMLElement,
);

registerServiceWorker();
