import { createDocContributors, createEditLink } from './utils';

describe('#utils createDocContributors', () => {
    it('should omit contributors when repoUrl is empty', () => {
        expect(createDocContributors(undefined, [{ name: 'Alice', login: 'alice' }])).toBeUndefined();
    });

    it('should attach GitHub avatar urls from login or a login-like author name', () => {
        expect(
            createDocContributors('https://github.com/docgeni/docgeni', [
                { name: 'Alice Chen', login: 'alice' },
                { name: 'Bob' },
                { name: 'Carol Zhang' },
            ]),
        ).toEqual([
            { name: 'Alice Chen', avatarUrl: 'https://github.com/alice.png' },
            { name: 'Bob', avatarUrl: 'https://github.com/Bob.png' },
            { name: 'Carol Zhang' },
        ]);
    });

    it('should keep contributor names without GitHub avatars for non-GitHub repositories', () => {
        expect(createDocContributors('https://gitlab.com/group/project', [{ name: 'Alice', login: 'alice' }])).toEqual([{ name: 'Alice' }]);
    });
});

describe('#utils createEditLink', () => {
    it('should create GitHub edit link from repoUrl and originPath', () => {
        expect(createEditLink('https://github.com/docgeni/docgeni', 'docs/guides/intro.md')).toEqual(
            'https://github.com/docgeni/docgeni/edit/master/docs/guides/intro.md',
        );
    });

    it('should support custom branch and normalize .git suffix', () => {
        expect(createEditLink('https://github.com/docgeni/docgeni.git', 'docs/guide.md', 'main')).toEqual(
            'https://github.com/docgeni/docgeni/edit/main/docs/guide.md',
        );
    });

    it('should support ssh repo url and gitlab edit route', () => {
        expect(createEditLink('git@github.com:docgeni/docgeni.git', './docs/a b.md')).toEqual(
            'https://github.com/docgeni/docgeni/edit/master/docs/a%20b.md',
        );
        expect(createEditLink('https://gitlab.com/group/project', 'docs/a.md')).toEqual(
            'https://gitlab.com/group/project/-/edit/master/docs/a.md',
        );
    });

    it('should return undefined when repoUrl or originPath is empty', () => {
        expect(createEditLink('', 'docs/a.md')).toBeUndefined();
        expect(createEditLink('https://github.com/docgeni/docgeni', '')).toBeUndefined();
    });
});
