const ALWAYS = () => true;

/**
 * ROLE: Info -> view. It picks the provider of the info and asks it for a view (a new iframe),
 * or for a view that adopts an iframe already in the page.
 */
export class ViewFactory {
  #registry;

  constructor(registry) {
    this.#registry = registry;
  }

  create(
    info,
    {
      fullscreen = true,
      controls = true,
      related = true,
      advance = ALWAYS
    } = {}
  ) {
    return this.#registry
      .get(info.provider)
      .createView({ fullscreen, controls, related, advance });
  }

  adopt(
    iframe,
    info,
    { fullscreen = true, controls = true, related = true } = {}
  ) {
    return this.#registry
      .get(info.provider)
      .createView({ iframe, fullscreen, controls, related });
  }
}
