import { setBuiltInComponents } from './built-in-components';
import label from './label/label.component';
import alert from './alert/alert.component';
import tabs from './tabs/tabs.component';
import segments from './segments/segments.component';
import codeCopy from './code-copy/code-copy.component';

export function loadBuiltInComponents() {
    setBuiltInComponents([tabs, segments, label, alert, codeCopy]);
}
