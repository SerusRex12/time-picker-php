<?php

declare(strict_types=1);

namespace SerusRex\TimePicker\View\Components;

use Illuminate\Contracts\View\View;
use Illuminate\View\Component;

/**
 * <x-time-picker value="08:30" name="start" required />
 *
 * No declared props on purpose: every attribute you pass (value, format,
 * minute-step, min, max, disabled, required, name, placeholder, label,
 * ok-label, cancel-label) is forwarded as-is to the <time-picker> element,
 * so this stays in sync with the element's own attributes without needing
 * a matching change here every time one is added.
 */
final class TimePicker extends Component
{
    public function render(): View
    {
        return view('time-picker::time-picker');
    }
}
