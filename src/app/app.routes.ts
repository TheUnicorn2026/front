import { Routes } from '@angular/router';
import { Login } from './login/login';
import { Home } from './home/home';
import { About } from './about/about';
import { Dashboard } from './dashboard/dashboard';
import { Suggestions } from './suggestions/suggestions';
import { Insight } from './insight/insight';
import { Profile } from './profile/profile';
import { Goals } from './goals/goals';

export const routes: Routes = [
    {path:'',component: Home},
    {path:'login', component: Login},
    {path:'about', component: About},
    {path:'dashboard', component: Dashboard},
    {path:'insight', component: Insight},
    {path:'suggestions', component: Suggestions},
    {path:'profile', component: Profile},
    {path:'goals', component: Goals}
];
