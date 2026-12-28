import { Injectable, Type } from '@angular/core';
import { LiveExample } from '../interfaces/public-api';

export interface ExampleLoadResult {
    moduleType: Type<any>;
    componentType: Type<any>;
    example: LiveExample;
}
@Injectable()
export abstract class ExampleLoader {
    enableIvy!: boolean;

    /**
     * Synchronously returns the example metadata when the loader can provide it.
     * Used to render the example title and source tabs during SSR/SSG before the
     * example module is loaded asynchronously.
     */
    getExample?(exampleKey: string): LiveExample | undefined;

    abstract load(exampleName: string): Promise<ExampleLoadResult>;
}
