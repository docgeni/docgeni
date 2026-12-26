import { Routes } from '@angular/router';
import { Home } from './pages/home/home.component';

const actualRoutes: Routes = [
    {
        path: '',
        component: Home,
    },
];

export const routes: Routes = [...actualRoutes];
