import { Continue } from "../school/School";
import { appUrl } from "../../ui/paths";
import { Icon } from "../../ui/Icon";
export function Home() {
  return (
    <>
      <section className="hero">
        <div>
          <h1>
            Ready to
            <br />
            <em>rock?</em>
          </h1>
          <p>Grab your sticks and find your beat!</p>
          <a className="cta" href={appUrl("/free-play")}>
            <span aria-hidden="true">▶</span> Start Free Play
          </a>
        </div>
        <img
          src={appUrl("/octo.svg")}
          alt="A smiling purple octopus playing a turquoise drum kit"
        />
      </section>
      <Continue />
      <h2>Choose your adventure</h2>
      <div className="grid md:grid-cols-3 gap-5">
        {(["Free Play", "Learn", "Play Along"] as const).map((name, i) => {
          const content = (
            <>
              <b>
                <Icon name={name} size={32} />
              </b>
              <div>
                <h3>{name}</h3>
                <p>
                  {
                    [
                      "Explore your drum kit",
                      "Learn new beats",
                      "Drum to your songs",
                    ][i]
                  }
                </p>
              </div>
              {i < 2 ? <Icon name="arrow" /> : <small>Coming soon</small>}
            </>
          );
          return i < 2 ? (
            <a
              key={name}
              href={appUrl(i === 0 ? "/free-play" : "/learn")}
              className="card"
            >
              {content}
            </a>
          ) : (
            <article className="card" key={name}>
              {content}
            </article>
          );
        })}
      </div>
    </>
  );
}
