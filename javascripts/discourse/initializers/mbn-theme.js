import { setOwner } from '@ember/owner';
import { withPluginApi } from 'discourse/lib/plugin-api';
import { schedule } from "@ember/runloop";

const PLUGIN_ID = 'mbn-theme';
const WALLPAPER_KEY = 'mbn_theme_wallpaper';

class MbnThemeWallpaper {
	WALLPAPER_DEFAULT = {
		wallpaper: '',
		alpha: null,
		contentAlpha: null,
		onMobile: false
	}

	api;
	styleRoot;
	wallpaperPreviewed = false;
	wallpaper = {...this.WALLPAPER_DEFAULT};

	constructor(owner, api) {
		setOwner(this, owner);
		this.api = api;
		this.styleRoot = document.body.parentElement.style;
		this.site = api.container.lookup('service:site');
		this.initialized = false;

		schedule("actions", () => {
			if (!this.initialized) {
				this.initialized = true;
				this.updateWallpaper();
			}
		});
		
		let user = api.getCurrentUser();
		if (user) {
			this.loadLocalStorage();
			this.loadUserSettings(user);
		} else {
			localStorage.removeItem(WALLPAPER_KEY);
		}

		api.onPageChange((url, title) => {
			if (this.wallpaperPreviewed) {
				this.wallpaperPreviewed = false;
				this.loadUserSettings(api.getCurrentUser());
			}
		});

		let _this = this;
		api.modifyClass('component:user-fields/dropdown', {
			pluginId: PLUGIN_ID,
			didUpdateAttrs() {
				if (this.field.id == settings.wallpaper_user_field) {
					_this.wallpaperPreviewed = true;
					_this.alterWallpaper(this.value);
				}
			}
		});
		api.modifyClass('component:user-fields/text', {
			pluginId: PLUGIN_ID,
			didUpdateAttrs() {
				if (this.field.id == settings.wallpaper_alpha_user_field) {
					_this.wallpaperPreviewed = true;
					_this.alterWallpaperAlpha(_this.toPct(this.value));
				} else if (this.field.id == settings.wallpaper_content_alpha_user_field) {
					_this.wallpaperPreviewed = true;
					_this.alterContentAlpha(_this.toPct(this.value));
				}
			}
		});
	}

	loadLocalStorage() {
		let data = localStorage.getItem(WALLPAPER_KEY);
		if (!data) {
			return false;
		}
		try {
			let wp = JSON.parse(data);
			this.wallpaper = {...this.WALLPAPER_DEFAULT, ...wp};
			return true;
		} catch(e) {
			localStorage.removeItem(WALLPAPER_KEY);
		}
		return false;
	}

	loadUserSettings(currentUser) {
		if (!currentUser) {
			return; 
		}
		const processSettings = (user) => {
			let wp = {
				wallpaper: user.user_fields[settings.wallpaper_user_field] || '',
				alpha: this.toPct(user.user_fields[settings.wallpaper_alpha_user_field]),
				contentAlpha: this.toPct(user.user_fields[settings.wallpaper_content_alpha_user_field]),
				onMobile: user.user_fields[settings.mobile_wallpaper_user_field] || false
			};
			localStorage.setItem(WALLPAPER_KEY, JSON.stringify(wp));
			this.wallpaper = {...this.WALLPAPER_DEFAULT, ...wp};
			if (this.initialized) {
				this.updateWallpaper();
			}
		}
		if (currentUser.user_fields === undefined) {
			currentUser.findDetails().then(processSettings);
		} else {
			processSettings(currentUser);
		}
	}

	toPct(value) {
		if (typeof value === 'string') {
			value = parseInt(value);
			if (!isNaN(value)) {
				return value / 100;
			}		
		}
		return null;
	}

	updateWallpaper() {
		if (this.site.mobileView && !this.wallpaper.onMobile) {
			return;
		}
		const currentJson = JSON.stringify(this.wallpaper);
		if (this.previousWallpaper === currentJson) {
			return;
		}
		this.previousWallpaper = currentJson;
		console.log('wallpaper set to:', this.wallpaper);
		this.alterWallpaper(this.wallpaper.wallpaper);
		this.alterWallpaperAlpha(this.wallpaper.wallpaperAlpha);
		this.alterContentAlpha(this.wallpaper.contentAlpha);
	}

	alterWallpaper(wallpaper) {
		if (!wallpaper || wallpaper === '') {
			wallpaper = 'waves';
		}
		wallpaper = wallpaper.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-');
		if (wallpaper === 'none') {
			this.styleRoot.setProperty('--wallpaper', 'none');
			this.styleRoot.setProperty('--sidebar-border-width', '1px');
		} else {
			this.styleRoot.setProperty('--wallpaper', 'var(--wallpaper-'+wallpaper+')');
			this.styleRoot.setProperty('--sidebar-border-width', '0');
		}
	}

	alterWallpaperAlpha(wallpaperAlpha) {
		if (typeof wallpaperAlpha === 'number') {
			this.styleRoot.setProperty('--bgblend-wallpaper-alpha', wallpaperAlpha);
		} else {
			this.styleRoot.removeProperty('--bgblend-wallpaper-alpha');
		}
	}

	alterContentAlpha(contentAlpha) {
		if (typeof contentAlpha === 'number') {
			this.styleRoot.setProperty('--bgblend-content-alpha', contentAlpha);
		} else {
			this.styleRoot.removeProperty('--bgblend-content-alpha');
		}
	}
}

export default {
	name: PLUGIN_ID,
	initialize(owner) {
		withPluginApi('1.34.0', (api) => {
			this.instance = new MbnThemeWallpaper(owner, api);
		});
	}
}
