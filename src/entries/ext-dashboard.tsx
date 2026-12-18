import { ExtensionBridgeAdapter } from '../adapters/extension-bridge';
import { mountCopi } from '../ui/mount';

const isPopup = document.documentElement.dataset.copiView === 'popup';
const adapter = new ExtensionBridgeAdapter(false);

mountCopi({
  adapter,
  displayMode: 'full',
  initialOpen: true,
  isPopup,
  activateHooks: false,
});
