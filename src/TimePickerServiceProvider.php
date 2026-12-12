<?php

declare(strict_types=1);

namespace SerusRex\TimePicker;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\ServiceProvider;
use SerusRex\TimePicker\View\Components\TimePicker;

final class TimePickerServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__ . '/../config/time-picker.php', 'time-picker');
    }

    public function boot(): void
    {
        $this->loadViewsFrom(__DIR__ . '/../resources/views', 'time-picker');
        Blade::component(TimePicker::class, 'time-picker');

        $this->publishes([
            __DIR__ . '/../config/time-picker.php' => config_path('time-picker.php'),
        ], 'time-picker-config');

        $this->publishes([
            __DIR__ . '/../resources/dist' => public_path('vendor/time-picker'),
        ], 'time-picker-assets');
    }
}
