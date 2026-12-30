import { Plugin } from '../plugins';
import { DocgeniContext } from '../docgeni.interface';
import { SiteBuilder } from './site-builder';
import { extractAngularCommandArgs, readNgBuildOptions, readNgServeOptions } from './utils';

const NAME = 'AngularSitePlugin';

export default class AngularSitePlugin implements Plugin {
    public siteBuilder: SiteBuilder;
    private ngCommandPromise?: Promise<void>;

    apply(context: DocgeniContext): void {
        context.hooks.beforeRun.tapPromise(NAME, async () => {
            this.siteBuilder = SiteBuilder.create(context);
            await this.siteBuilder.build();
            context.enableIvy = this.siteBuilder.enableIvy;
        });

        // Start ng build/serve as soon as generated site files and routes are ready so remaining
        // deferred content work overlaps with the Angular build phase.
        context.hooks.contentReady.tap(NAME, () => {
            this.startNgCommand(context);
        });

        context.hooks.done.tapPromise(NAME, async () => {
            await this.startNgCommand(context);
        });
    }

    private startNgCommand(context: DocgeniContext): Promise<void> | undefined {
        const { skipSite } = context.config as { skipSite: boolean };
        if (skipSite || !this.siteBuilder) {
            return undefined;
        }
        if (!this.ngCommandPromise) {
            const ngCommandArgs = extractAngularCommandArgs(context.config, context.watch ? readNgServeOptions() : readNgBuildOptions());
            const promise = this.siteBuilder.runNgCommand(ngCommandArgs);
            // Avoid unhandled rejection warnings until done hook awaits the same promise.
            promise.catch(() => {});
            this.ngCommandPromise = promise;
        }
        return this.ngCommandPromise;
    }
}
