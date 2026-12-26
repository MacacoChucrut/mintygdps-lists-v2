import home from '../pages/home.js';
import list from '../pages/list.js';
import leaderboard from '../pages/leaderboard.js';
import roulette from '../pages/roulette.js';
import packs from '../pages/packs.js';
import admin from '../pages/admin.js';

export default [
    { path: '/admin', component: admin },
    { path: '/', component: home },

    {
        path: '/:listName',
        component: list,
        props: true
    },
    {
        path: '/:listName/leaderboard',
        component: leaderboard,
        props: true
    },
    {
        path: '/:listName/packs',
        component: packs,
        props: true
    },
    {
        path: '/:listName/roulette',
        component: roulette,
        props: true
    }
];