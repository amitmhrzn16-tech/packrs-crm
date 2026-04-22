import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const autoload = path.join(root, 'vendor', 'autoload.php');

if (!fs.existsSync(autoload)) {
    console.error(
        '\n  Missing Composer dependencies (vendor/autoload.php).\n  From the project root run:\n\n    composer install\n\n',
    );
    process.exit(1);
}
