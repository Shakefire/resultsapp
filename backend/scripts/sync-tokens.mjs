import fs from 'node:fs';

const jsonPath = 'C:/Users/user/AppData/Roaming/xdg.config/cloudflare/config/default.json';
const tomlPath = 'C:/Users/user/AppData/Roaming/xdg.config/.wrangler/config/default.toml';

const cfConfig = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
let toml = fs.readFileSync(tomlPath, 'utf8');

toml = toml.replace(/oauth_token\s*=\s*"[^"]*"/, `oauth_token = "${cfConfig.oauth_token}"`);
toml = toml.replace(/refresh_token\s*=\s*"[^"]*"/, `refresh_token = "${cfConfig.refresh_token}"`);
toml = toml.replace(/expiration_time\s*=\s*"[^"]*"/, `expiration_time = "${cfConfig.expiration_time}"`);

fs.writeFileSync(tomlPath, toml, 'utf8');
console.log('Successfully synchronized active Cloudflare tokens into default.toml');
