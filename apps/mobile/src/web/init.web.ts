import { preload } from './file-system';
import { applyWebCopy } from './web-copy';

// Load stored files into memory at start so the app's synchronous file checks see them from the first screen.
void preload();
// Browser wording for strings that the shared screens phrase for a phone.
applyWebCopy();
