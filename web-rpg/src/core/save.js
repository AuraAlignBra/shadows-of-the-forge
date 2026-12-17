const KEY='shadows-forge-web-save-v1';
export function save(data){try{localStorage.setItem(KEY,JSON.stringify(data));return true;}catch{return false;}}
export function load(){try{const raw=localStorage.getItem(KEY);return raw?JSON.parse(raw):null;}catch{return null;}}
export function clear(){localStorage.removeItem(KEY);}