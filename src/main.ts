import './style.css';
import { requestPersistence } from './db';
import { addScreen } from './screens/add';
import { detailScreen } from './screens/detail';
import { groupAddScreen, groupEditScreen, groupScreen, makeGroupScreen, makeSectionsScreen } from './screens/group';
import { listScreen } from './screens/list';
import { practiceScreen, transitionsScreen, wholePoemScreen } from './screens/practice';
import { versionsScreen } from './screens/versions';
import { setUpUpdates } from './update';

const root = document.getElementById('app')!;

async function route() {
  const [, page, id, mode] = location.hash.split('/');
  window.scrollTo(0, 0);
  try {
    if (page === 'add') await addScreen(root);
    else if (page === 'edit' && id) await addScreen(root, id);
    else if (page === 'versions') await versionsScreen(root);
    else if (page === 'poem' && id) await detailScreen(root, id);
    else if (page === 'group' && id && mode === 'edit') await groupEditScreen(root, id);
    else if (page === 'group' && id && mode === 'add') await groupAddScreen(root, id);
    else if (page === 'group' && id && mode === 'transitions') await transitionsScreen(root, id);
    else if (page === 'group' && id && mode === 'practice') await wholePoemScreen(root, id);
    else if (page === 'group' && id) await groupScreen(root, id);
    else if (page === 'makegroup' && id) await makeGroupScreen(root, id);
    else if (page === 'sections' && id) await makeSectionsScreen(root, id);
    else if (page === 'practice' && id) await practiceScreen(root, id, mode === 'run' || mode === 'missed' ? mode : 'whole');
    else await listScreen(root);
  } catch (e) {
    root.textContent = `Something went wrong: ${(e as Error).message}`;
  }
}

window.addEventListener('hashchange', () => void route());
void requestPersistence();
setUpUpdates();
void route();
