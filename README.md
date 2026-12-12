# time-picker (Laravel)

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-ffdd00?style=flat&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/serusrex12)

Laravel Blade component for [`<time-picker>`](https://github.com/SerusRex12/time-picker): a clock-dial time picker Web Component, themeable with CSS variables, form-associated.

This package ships the component itself and the `define.js` asset it needs — nothing to install from npm.

## Install

```bash
composer require serusrex/time-picker
php artisan vendor:publish --tag=time-picker-assets
```

## Usage

```blade
<x-time-picker name="start" value="08:30" required />
```

Every attribute you pass — `value`, `format`, `minute-step`, `min`, `max`, `disabled`, `required`, `name`, `placeholder`, `label`, `ok-label`, `cancel-label`, `clear-label`, `for` — is forwarded as-is to the `<time-picker>` element, so this component stays in sync with the element's own attributes. See the [core project's README](https://github.com/SerusRex12/time-picker#readme) for what each one does, and for theming with `--tp-*` CSS custom properties.

The `<script type="module">` tag that defines the element is included automatically, once per page, no matter how many `<x-time-picker>` you use.

### Changing where the asset is served from

By default the published asset lives at `public/vendor/time-picker/define.js`. To serve it elsewhere (a CDN, a different public path), publish the config and change `asset_path`:

```bash
php artisan vendor:publish --tag=time-picker-config
```

```php
// config/time-picker.php
return [
    'asset_path' => 'vendor/time-picker/define.js',
];
```

### Keeping the vendored asset in sync

This package vendors a built copy of `@serusrex/time-picker`'s core JS so it works with no npm step. When the npm package gets a new release, this package's assets get re-copied and re-tagged to match — check this repo's releases if you want the latest core fixes.
