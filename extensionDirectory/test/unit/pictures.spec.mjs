import { expect } from 'chai';
import fs from 'fs';

const folder = new URL('../../', import.meta.url);
const sources = ['components/', 'components/filings/', 'static/']
  .flatMap((dir) => fs.readdirSync(new URL(dir, folder)).map((name) => dir + name))
  .filter((name) => /\.(vue|html|css|json)$/.test(name));

describe('pictures', () => {
  it('has every picture that the pages and manifest name', () => {
    const named = sources.flatMap((source) =>
      (fs.readFileSync(new URL(source, folder), 'utf8').match(/(\.\.\/)?images\/[\w-]+\.(png|svg|jpe?g|gif)/g) || []).map((picture) => ({ source, picture }))
    );
    expect(named).to.not.be.empty;
    // The bundler takes "../images/" from this folder's images/. Everything else is served from static/images/.
    const file = ({ source, picture }) => (picture.startsWith('../') ? new URL(picture, new URL(source, folder)) : new URL(`static/${picture}`, folder));
    expect(named.filter((entry) => !fs.existsSync(file(entry)))).to.deep.equal([]);
  });
});
